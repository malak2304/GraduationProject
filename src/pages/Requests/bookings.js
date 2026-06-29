import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders, buildImageUrl, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';

/** PUT /api/v1/bookings/{bookingId}/confirm-completion — tourist confirms the
 *  provider's "tour completed" request. */
export const confirmBookingCompletion = async (lang, bookingId) =>
  axios.put(`${API_BASE_URL}/api/v1/bookings/${bookingId}/confirm-completion`, null, {
    headers: getApiHeaders(lang, localStorage.getItem('token')),
  });

/** PUT /api/v1/bookings/{bookingId}/cancel — tourist cancels their own booking
 *  (allowed while it's still PENDING or ACCEPTED). */
export const cancelBooking = async (lang, bookingId) =>
  axios.put(`${API_BASE_URL}/api/v1/bookings/${bookingId}/cancel`, null, {
    headers: getApiHeaders(lang, localStorage.getItem('token')),
  });

/** POST /api/v1/bookings/{bookingId}/provider-review — tourist rates the
 *  provider; this is what shows up on the provider's profile. */
export const createProviderReview = async (lang, bookingId, { stars, comment }) =>
  axios.post(
    `${API_BASE_URL}/api/v1/bookings/${bookingId}/provider-review`,
    { stars, comment: comment || '' },
    { headers: getApiHeaders(lang, localStorage.getItem('token')) },
  );

/**
 * Best-effort lookup of a booking's provider avatar (for the review modal).
 * The notification payload has no image, so resolve it from the booking list,
 * then fall back to the provider's profile picture via providerId.
 */
export const getBookingProviderImage = async (lang, bookingId) => {
  if (bookingId == null) return null;
  const headers = getApiHeaders(lang, localStorage.getItem('token'));
  try {
    const res = await axios.get(`${API_BASE_URL}/api/v1/bookings/tourist/me`, {
      params: { page: 0, size: 100 }, headers,
    });
    const body = res.data?.data ?? res.data;
    const list = Array.isArray(body) ? body : (body?.content || []);
    const item = list.find((b) => String(b.bookingId ?? b.id) === String(bookingId));
    if (!item) return null;

    const direct = item.providerImageUrl || item.providerImgUrl || item.providerProfilePicture || item.providerImage;
    if (direct) return buildImageUrl(direct);

    const providerId = item.providerId ?? item.provider?.id;
    if (providerId != null) {
      const pr = await axios.get(`${API_BASE_URL}/api/v1/providers/${providerId}`, { headers });
      const p = pr.data?.data ?? pr.data;
      return buildImageUrl(p?.providerImgUrl || p?.profilePicture || p?.profilePictureUrl || p?.image);
    }
    return null;
  } catch (err) {
    console.warn('Provider image lookup error:', err.message);
    return null;
  }
};

/**
 * Maps the API booking status to the UI tab key.
 * WAITING_FOR_CONFIRMATION is intentionally dropped (return null) so those
 * bookings are hidden from the "My Trip" screen.
 */
const STATUS_MAP = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  COMPLETED: 'done',
  CANCELLED: 'cancelled',
};

export const normalizeStatus = (apiStatus) => STATUS_MAP[apiStatus] || null;

/** Visual meta per UI status (dot colour + bilingual label). */
export const STATUS_META = {
  pending: { en: 'Pending', ar: 'قيد الانتظار', dot: 'bg-amber-400', text: 'text-amber-300' },
  accepted: { en: 'Accepted', ar: 'مقبول', dot: 'bg-green-400', text: 'text-green-300' },
  rejected: { en: 'Rejected', ar: 'مرفوض', dot: 'bg-red-400', text: 'text-red-300' },
  done: { en: 'Complete', ar: 'مكتمل', dot: 'bg-sky-400', text: 'text-sky-300' },
  cancelled: { en: 'Cancelled', ar: 'ملغي', dot: 'bg-white/40', text: 'text-white/60' },
};

/** LocalTime → "h:mm AM/PM". Accepts { hour, minute }, "HH:mm:ss" or [h, m]. */
const formatBookingTime = (t) => {
  if (!t) return '';
  let h, m;
  if (typeof t === 'string') {
    [h, m] = t.split(':').map(Number);
  } else if (Array.isArray(t)) {
    [h, m] = t;
  } else {
    h = t.hour;
    m = t.minute;
  }
  h = h ?? 0;
  const mm = String(m ?? 0).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${ampm}`;
};

/** "2026-06-17" → localized date. variant: 'short' | 'full'. */
const formatBookingDate = (dateStr, lang, variant = 'short') => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  const opts = variant === 'full'
    ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  return date.toLocaleDateString(locale, opts);
};

/**
 * Maps a raw booking from GET /api/v1/bookings/tourist/me into the shape the
 * Requests / TripDetails UI consumes. Returns null for hidden statuses.
 */
export const mapBooking = (item, lang = 'en') => {
  const status = normalizeStatus(item.status);
  if (!status) return null;

  return {
    id: item.bookingId,
    status,
    placeName: item.placeNameEn || item.placeNameAr || '',
    placeNameAr: item.placeNameAr || item.placeNameEn || '',
    governorate: item.governorateEn || item.governorateAr || 'Egypt',
    governorateAr: item.governorateAr || item.governorateEn || 'مصر',
    image: buildImageUrl(item.placeImageUrl) || DEFAULT_PLACE_IMAGE,
    provider: item.providerFullName || '',
    serviceName: item.serviceNameEn || item.serviceNameAr || '',
    serviceNameAr: item.serviceNameAr || item.serviceNameEn || '',
    date: formatBookingDate(item.bookingDate, lang, 'short'),
    dateFull: formatBookingDate(item.bookingDate, lang, 'full'),
    time: formatBookingTime(item.bookingTime),
    duration: item.durationHours ?? 0,
    durationDays: item.durationDays ?? 0,
    // Drivers are booked per day, every other service per hour.
    isDriver: (item.serviceCode || '').toUpperCase() === 'DRIVER'
      || /driver/i.test(item.serviceNameEn || '')
      || /سائق/.test(item.serviceNameAr || ''),
    people: item.numberOfPeople ?? 0,
    price: item.totalPrice ?? 0,
    // Optional note the provider attaches when accepting/rejecting the booking.
    responseMessage: item.providerResponseMessage || '',
    // Provider phone shown to the tourist when available.
    phone: item.providerPhoneNumber || item.provider?.phone || item.phoneNumber || '',
  };
};
