import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders, buildImageUrl, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';

const token = () => localStorage.getItem('token');
const headers = (lang) => getApiHeaders(lang, token());

/** Unwrap the ApiResponse envelope. */
const unwrap = (res) => res.data?.data ?? res.data;

/** Provider display name: prefer firstName/lastName, fall back to fullName. */
export const providerFullName = (p) =>
  (`${p?.firstName || ''} ${p?.lastName || ''}`.trim() || p?.fullName || '');

/* Vehicle / languages can arrive flat (vehicleDetails / languages) or nested
   under `service` — read whichever the server actually sends. */
export const getVehicle = (p) => p?.vehicleDetails || p?.service?.driverProfile || null;
export const getLangs = (p) => p?.languages || p?.service?.providerLanguages || [];

/** Derive the service from the profile: DRIVER (has a vehicle), TRANSLATOR
 *  (has languages), otherwise GUIDE. Returns null when it can't be told. */
export const detectService = (p) => {
  if (!p) return null;
  if (getVehicle(p)) return 'DRIVER';
  if (getLangs(p).length) return 'TRANSLATOR';
  if ((p.ratePerDay ?? 0) > 0 && !(p.ratePerHour ?? 0)) return 'DRIVER';
  return null;
};
/** Unwrap a Spring Page or plain array. */
const listOf = (payload) => (Array.isArray(payload) ? payload : (payload?.content || []));

/* ── Provider profile / dashboard ── */
export const getProviderProfile = async (lang) =>
  unwrap(await axios.get(`${API_BASE_URL}/api/v1/providers/me`, { headers: headers(lang) }));

/** User account info (email, phone, country, gender) — not in /providers/me. */
export const getUser = async (lang) =>
  unwrap(await axios.get(`${API_BASE_URL}/api/v1/users/me`, { headers: headers(lang) }));

export const getDashboardOverview = async (lang) =>
  unwrap(await axios.get(`${API_BASE_URL}/api/v1/providers/dashboard/overview`, { headers: headers(lang) }));

export const toggleAvailability = async (lang) =>
  unwrap(await axios.patch(`${API_BASE_URL}/api/v1/providers/me/availability`, null, { headers: headers(lang) }));

export const getEarningsStats = async (lang) =>
  unwrap(await axios.get(`${API_BASE_URL}/api/v1/providers/me/earnings-stats`, { headers: headers(lang) }));

/** Public list of all languages: { id, nameAr, nameEn, code, createdAt }. */
export const getLanguages = async (lang) =>
  listOf(unwrap(await axios.get(`${API_BASE_URL}/api/v1/languages`, { headers: headers(lang) })));

export const getMyReviews = async (lang, page = 0, size = 20) =>
  listOf(unwrap(await axios.get(`${API_BASE_URL}/api/v1/providers/me/reviews`, {
    params: { page, size }, headers: headers(lang),
  })));

/** Update provider profile (multipart: provider JSON + optional photo). */
export const updateProviderProfile = async (lang, providerDto, photoFile) => {
  const fd = new FormData();
  fd.append('provider', new Blob([JSON.stringify(providerDto)], { type: 'application/json' }));
  if (photoFile) fd.append('photo', photoFile);
  return unwrap(await axios.put(`${API_BASE_URL}/api/v1/providers/me`, fd, { headers: headers(lang) }));
};

/* ── Provider bookings ── */
export const getProviderBookings = async (lang, status, page = 0, size = 100) =>
  listOf(unwrap(await axios.get(`${API_BASE_URL}/api/v1/bookings/provider/me`, {
    params: status ? { status, page, size } : { page, size },
    headers: headers(lang),
  })));

export const acceptBooking = async (lang, bookingId, message) =>
  unwrap(await axios.put(`${API_BASE_URL}/api/v1/bookings/${bookingId}/accept`,
    { providerResponseMessage: message || '' }, { headers: headers(lang) }));

export const rejectBooking = async (lang, bookingId, message) =>
  unwrap(await axios.put(`${API_BASE_URL}/api/v1/bookings/${bookingId}/reject`,
    { providerResponseMessage: message || '' }, { headers: headers(lang) }));

export const completeBooking = async (lang, bookingId) =>
  unwrap(await axios.put(`${API_BASE_URL}/api/v1/bookings/${bookingId}/complete`, null, { headers: headers(lang) }));

/* ── Mappers / formatters ── */
const STATUS_UI = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  COMPLETED: 'done',
  WAITING_FOR_CONFIRMATION: 'waiting',
  CANCELLED: 'cancelled',
};
export const uiStatus = (raw) => STATUS_UI[raw] || 'pending';

/** LocalTime → "h:mm AM/PM". Accepts { hour, minute }, "HH:mm:ss" or [h, m]. */
export const formatTime = (t) => {
  if (!t) return '';
  let h, m;
  if (typeof t === 'string') [h, m] = t.split(':').map(Number);
  else if (Array.isArray(t)) [h, m] = t;
  else { h = t.hour; m = t.minute; }
  h = h ?? 0;
  const mm = String(m ?? 0).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${ampm}`;
};

/** "2026-06-17" → localized date. variant: 'short' | 'full'. */
export const formatDate = (dateStr, lang, variant = 'short') => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  const opts = variant === 'full'
    ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  return d.toLocaleDateString(locale, opts);
};

/** Maps a raw provider booking into the shape the provider screens consume. */
export const mapBooking = (item, lang = 'en') => ({
  id: item.bookingId,
  rawStatus: item.status,
  status: uiStatus(item.status),
  placeName: item.placeNameEn || item.placeNameAr || '',
  placeNameAr: item.placeNameAr || item.placeNameEn || '',
  governorate: item.governorateEn || item.governorateAr || 'Egypt',
  governorateAr: item.governorateAr || item.governorateEn || 'مصر',
  image: buildImageUrl(item.placeImageUrl) || DEFAULT_PLACE_IMAGE,
  tourist: item.touristFullName || '',
  serviceName: item.serviceNameEn || item.serviceNameAr || '',
  serviceNameAr: item.serviceNameAr || item.serviceNameEn || '',
  date: formatDate(item.bookingDate, lang, 'short'),
  dateFull: formatDate(item.bookingDate, lang, 'full'),
  time: formatTime(item.bookingTime),
  duration: item.durationHours ?? 0,
  durationDays: item.durationDays ?? 0,
  // Drivers are booked per day, every other service per hour.
  isDriver: (item.serviceCode || '').toUpperCase() === 'DRIVER'
    || /driver/i.test(item.serviceNameEn || '')
    || /سائق/.test(item.serviceNameAr || ''),
  people: item.numberOfPeople ?? 0,
  price: item.totalPrice ?? 0,
  // Optional free-text note the tourist sent with the request.
  notes: item.additionalNotes || '',
  phone: item.touristPhoneNumber || item.providerPhoneNumber || item.phoneNumber || '',
  // Tourist-chosen pickup point (lat/lng); null when not provided.
  pickupLat: item.pickupLatitude ?? null,
  pickupLng: item.pickupLongitude ?? null,
});

/** Booking duration text: days for drivers, hours otherwise, with a fallback to
 *  whichever value is non-zero so we never render a bare "0". */
export const durationLabel = (trip, isRTL) => {
  const days = Number(trip?.durationDays) || 0;
  const hours = Number(trip?.duration) || 0;
  const dayUnit = isRTL ? 'يوم' : 'days';
  const hourUnit = isRTL ? 'ساعات' : 'hours';
  if (trip?.isDriver) return days ? `${days} ${dayUnit}` : `${hours} ${hourUnit}`;
  return hours ? `${hours} ${hourUnit}` : `${days} ${dayUnit}`;
};
