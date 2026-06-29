import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders, buildImageUrl } from '../../utils/placeApi';
import AuthImage from '../AuthImage/AuthImage';
import PickupPicker from '../PickupPicker/PickupPicker';

/* Glass styles shared with PlaceDetails. */
const INNER = 'bg-linear-to-b from-[#7a4a36]/55 to-[#3c5573]/55 border border-white/15 rounded-2xl';
const BTN_GRADIENT =
  'bg-linear-to-r from-[#965C3F] to-[#4B698B] hover:from-[#7a4a32] hover:to-[#3a5470] text-white font-semibold transition shadow-md border border-white/15';

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)} mins ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  return `${Math.floor(diff / 86400)} days ago`;
};

/* DRIVER is paid per day, the rest per hour. */
const rateUnit = (serviceCode, isRTL) =>
  serviceCode === 'DRIVER'
    ? (isRTL ? 'لليوم' : 'Per Day')
    : (isRTL ? 'للساعة' : 'Per Hour');

const mapLanguages = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((l) => {
          if (typeof l === 'string') return { name: l, nameAr: '', level: '' };
          return {
            name: l?.nameEn || l?.name || l?.language || l?.nameAr || '',
            nameAr: l?.nameAr || '',
            level: l?.proficiencyLevel || l?.level || '',
          };
        })
        .filter((l) => l.name)
    : [];

/* Normalize a provider object (works for both the list and detail endpoints). */
const mapProvider = (p, i = 0) => {
  const name =
    p?.fullName ||
    `${p?.firstName || ''} ${p?.lastName || ''}`.trim() ||
    p?.name ||
    p?.userName ||
    'Provider';
  const driver = p?.service?.driverProfile || p?.driverProfile || null;
  // Languages live inside `service` in the detail response.
  const languageList = p?.service?.providerLanguages || p?.providerLanguages || p?.languages;

  // Experience can live at the top level or inside the role-specific profile
  // under `service` (e.g. service.guideProfile.yearsOfExperience).
  const serviceProfiles = p?.service && typeof p.service === 'object'
    ? Object.values(p.service).filter((v) => v && typeof v === 'object')
    : [];
  const experienceYears =
    p?.experienceYears ??
    p?.yearsOfExperience ??
    serviceProfiles
      .map((sp) => sp.yearsOfExperience ?? sp.experienceYears ?? sp.experience ?? sp.yearsExperience)
      .find((v) => v != null) ??
    null;

  return {
    id: p?.id ?? p?.providerId ?? p?.userId ?? i,
    name,
    image: buildImageUrl(
      p?.providerImgUrl || p?.profilePicture || p?.profilePictureUrl || p?.image || p?.imageUrl
    ),
    rating: Number(p?.averageRating ?? p?.rating ?? 0),
    reviewsCount: p?.totalReviews ?? p?.reviewsCount ?? p?.numOfReviews ?? p?.reviewCount ?? 0,
    ratePerHour: p?.ratePerHour ?? null,
    ratePerDay: p?.ratePerDay ?? null,
    rateFallback: p?.rate ?? p?.price ?? null,
    experienceYears,
    bio: p?.bio || p?.about || p?.description || p?.aboutMe || '',
    languages: mapLanguages(languageList),
    vehicle: driver
      ? {
          type: driver.vehicleType || '',
          model: driver.vehicleModel || '',
          name: driver.vehicleName || driver.vehicleColor || '',
          capacity: driver.vehicleCapacity ?? null,
        }
      : null,
    reviews: Array.isArray(p?.reviews) ? p.reviews.map(mapReview) : [],
    raw: p,
  };
};

const mapReview = (r, i = 0) => ({
  id: r?.id ?? i,
  name: r?.name || r?.touristName || r?.userName || r?.reviewerName || 'User',
  image: buildImageUrl(r?.profilePictureUrl || r?.touristImage || r?.userProfilePicture || r?.image),
  rating: Number(r?.rating ?? r?.stars ?? 0),
  comment: r?.comment || r?.content || r?.review || r?.text || '',
  createdAt: r?.createdAt || r?.updatedAt || null,
});

const extractList = (data) => {
  const body = data?.data ?? data;
  if (Array.isArray(body)) return body;
  return body?.content || body?.items || body?.providers || [];
};

export default function ProvidersModal({ serviceCode, serviceTitle, serviceTitleAr, placeId, isRTL, lang, onClose }) {
  const isDriver = serviceCode === 'DRIVER';

  const [view, setView] = useState('list'); // 'list' | 'profile' | 'booking'
  const [providers, setProviders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Booking form
  const [form, setForm] = useState({ date: '', time: '', people: '', duration: '', notes: '' });
  const [isBooking, setIsBooking] = useState(false);
  const [bookingDone, setBookingDone] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const title = isRTL ? serviceTitleAr : serviceTitle;

  // Pick the rate relevant to this service (per day for drivers, per hour otherwise).
  const pickRate = (p) =>
    (isDriver ? (p?.ratePerDay ?? p?.ratePerHour) : (p?.ratePerHour ?? p?.ratePerDay)) ?? p?.rateFallback;

  const fetchProviders = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/api/v1/providers`, {
        params: { serviceCode, page: 0, size: 20 },
        headers: getApiHeaders(lang, token),
      });
      setProviders(extractList(res.data).map(mapProvider));
    } catch (err) {
      console.warn('Could not load providers:', err.message);
      setError(isRTL ? 'تعذر تحميل مزودي الخدمة.' : 'Could not load providers.');
    } finally {
      setIsLoading(false);
    }
  }, [serviceCode, lang, isRTL]);

  useEffect(() => { fetchProviders(); }, [fetchProviders]);

  /* Open a provider's profile: fetch full details + reviews from their endpoints. */
  const openProfile = async (p) => {
    setSelected(p);
    setView('profile');
    setProfileLoading(true);
    try {
      const token = localStorage.getItem('token');
      const headers = getApiHeaders(lang, token);
      const [detailRes, reviewsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/v1/providers/${p.id}`, { headers }),
        axios.get(`${API_BASE_URL}/api/v1/providers/${p.id}/reviews`, {
          params: { page: 0, size: 10 }, headers,
        }).catch(() => null),
      ]);
      const detail = mapProvider(detailRes.data?.data || detailRes.data);
      if (reviewsRes) detail.reviews = extractList(reviewsRes.data).map(mapReview);
      setSelected({ ...detail, id: p.id });
    } catch (err) {
      console.warn('Could not load provider details:', err.message);
      // Keep the list data we already have.
    } finally {
      setProfileLoading(false);
    }
  };

  const openBooking = (p) => {
    setSelected(p);
    setForm({ date: '', time: '', people: '', duration: '', notes: '', pickupLat: null, pickupLng: null });
    setBookingDone(false);
    setBookingError('');
    setView('booking');
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!form.date || !form.time || !form.people || !form.duration) return;
    setIsBooking(true);
    setBookingError('');
    try {
      const token = localStorage.getItem('token');
      const [hour, minute] = (form.time || '0:0').split(':').map((n) => Number(n) || 0);
      const pad = (n) => String(n).padStart(2, '0');
      const payload = {
        providerId: selected.id,
        bookingDate: form.date,
        // Backend parses LocalTime from a "HH:mm:ss" string (not the object the
        // Swagger example shows — that triggers "Expected array or string").
        bookingTime: `${pad(hour)}:${pad(minute)}:00`,
        numberOfPeople: Number(form.people),
        additionalNotes: form.notes || '',
        // DRIVER is booked per day, every other service per hour.
        ...(isDriver
          ? { durationDays: Number(form.duration) }
          : { durationHours: Number(form.duration) }),
      };
      if (placeId != null && placeId !== '') payload.placeId = Number(placeId);
      if (form.pickupLat != null && form.pickupLng != null) {
        payload.pickupLatitude = form.pickupLat;
        payload.pickupLongitude = form.pickupLng;
      }

      await axios.post(`${API_BASE_URL}/api/v1/bookings`, payload, {
        headers: { ...getApiHeaders(lang, token), 'Content-Type': 'application/json' },
      });
      setBookingDone(true);
    } catch (err) {
      console.warn('Booking error:', err.response?.data || err.message);
      setBookingError(isRTL ? 'تعذر إتمام الحجز. حاول مرة أخرى.' : 'Could not complete the booking. Please try again.');
    } finally {
      setIsBooking(false);
    }
  };

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const Stars = ({ value }) => (
    <span className="text-amber-400 text-xs font-bold flex items-center gap-1">
      <i className="fa-solid fa-star text-[10px]" />
      {Number(value).toFixed(1)}
    </span>
  );

  return (
    <div className={`fixed inset-0 z-[60] flex items-center justify-center ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* List panel */}
      <div
        className="relative z-10 w-full max-w-3xl mx-4 max-h-[90vh] overflow-y-auto rounded-[28px] bg-linear-to-b from-[#A56F4D] via-[#6F7894] to-[#5D7BA0] border border-white/20 shadow-2xl scrollbar-thumb-only p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-4 mb-5">
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-black/30 border border-white/30 flex items-center justify-center text-white hover:bg-black/50 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <div>
            <h2 className="text-white font-bold text-xl leading-tight">
              {isRTL ? `${title} المتاحون` : `Available ${title}s`}
            </h2>
            <p className="text-white/70 text-xs">
              {isRTL ? `${providers.length} مزود متاح` : `${providers.length} Providers Available`}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <i className="fa-solid fa-spinner animate-spin text-white text-3xl" />
          </div>
        ) : error ? (
          <p className="text-red-300 text-center py-10">{error}</p>
        ) : providers.length === 0 ? (
          <p className="text-white/60 text-center py-10">
            {isRTL ? 'لا يوجد مزودون متاحون حالياً.' : 'No providers available right now.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map((p) => {
              const rate = pickRate(p);
              return (
                <div key={p.id} className={`${INNER} p-4 flex flex-col gap-3`}>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-white/15 border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                      <AuthImage src={p.image} alt="" className="w-full h-full object-cover"
                        placeholder={<i className="fa-solid fa-user text-white/60" />} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-white font-bold text-sm truncate">{p.name}</div>
                      <div className="flex items-center gap-2">
                        <Stars value={p.rating} />
                        <span className="text-white/60 text-xs">({p.reviewsCount} Reviews)</span>
                      </div>
                      {rate != null && (
                        <div className="text-white/90 text-xs font-semibold mt-0.5">
                          ${rate} {rateUnit(serviceCode, isRTL)}
                        </div>
                      )}
                    </div>
                  </div>
                  {p.bio && <p className="text-white/80 text-xs leading-relaxed line-clamp-2">{p.bio}</p>}
                  <div className="flex gap-2 mt-auto">
                    <button
                      onClick={() => openProfile(p)}
                      className="flex-1 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold rounded-full py-2 transition"
                    >
                      {isRTL ? 'عرض الملف' : 'View Profile'}
                    </button>
                    <button
                      onClick={() => openBooking(p)}
                      className={`flex-1 ${BTN_GRADIENT} rounded-full py-2 text-xs`}
                    >
                      {isRTL ? 'اختيار' : 'Select'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Profile dialog */}
      {view === 'profile' && selected && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4" onClick={() => setView('list')}>
          <div
            className="relative w-full max-w-md max-h-[88vh] overflow-y-auto rounded-[24px] bg-linear-to-b from-[#5D7BA0] to-[#3c5573] border border-white/20 shadow-2xl scrollbar-thumb-only p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setView('list')}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/30 border border-white/30 flex items-center justify-center text-white hover:bg-black/50 transition"
            >
              <i className="fa-solid fa-xmark" />
            </button>

            {/* Header */}
            <div className="flex flex-col items-center text-center mb-5">
              <div className="w-24 h-24 rounded-full bg-white/15 border-2 border-white/30 overflow-hidden flex items-center justify-center mb-3">
                <AuthImage src={selected.image} alt="" className="w-full h-full object-cover"
                  placeholder={<i className="fa-solid fa-user text-white/60 text-3xl" />} />
              </div>
              <h3 className="text-white font-bold text-lg">{selected.name}</h3>
              <div className="flex items-center gap-2 mt-1">
                <Stars value={selected.rating} />
                <span className="text-white/60 text-xs">({selected.reviewsCount} Reviews)</span>
              </div>
              {pickRate(selected) != null && (
                <div className="text-white/90 text-sm font-semibold mt-1">
                  ${pickRate(selected)} {rateUnit(serviceCode, isRTL)}
                </div>
              )}
            </div>

            {profileLoading ? (
              <div className="flex justify-center py-8">
                <i className="fa-solid fa-spinner animate-spin text-white text-2xl" />
              </div>
            ) : (
              <>
                {/* Experience */}
                {selected.experienceYears != null && (
                  <div className={`${INNER} p-3 mb-3`}>
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-1">
                      <i className="fa-solid fa-award" /> {isRTL ? 'الخبرة' : 'Experience'}
                    </div>
                    <p className="text-white/85 text-xs">
                      {isRTL ? `${selected.experienceYears} سنوات خبرة` : `${selected.experienceYears} Years of Experience`}
                    </p>
                  </div>
                )}

                {/* Vehicle (drivers) */}
                {selected.vehicle && (selected.vehicle.type || selected.vehicle.model) && (
                  <div className={`${INNER} p-3 mb-3`}>
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-1">
                      <i className="fa-solid fa-car" /> {isRTL ? 'السيارة' : 'Vehicle'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selected.vehicle.type && (
                        <span className="bg-white/15 border border-white/20 text-white/90 text-xs rounded-full px-3 py-1">
                          {selected.vehicle.type}
                        </span>
                      )}
                      {selected.vehicle.model && (
                        <span className="bg-white/15 border border-white/20 text-white/90 text-xs rounded-full px-3 py-1">
                          {selected.vehicle.model}
                        </span>
                      )}
                      {selected.vehicle.name && (
                        <span className="bg-white/15 border border-white/20 text-white/90 text-xs rounded-full px-3 py-1">
                          {selected.vehicle.name}
                        </span>
                      )}
                      {selected.vehicle.capacity != null && (
                        <span className="bg-white/15 border border-white/20 text-white/90 text-xs rounded-full px-3 py-1">
                          <i className="fa-solid fa-users text-[10px] mr-1" />
                          {selected.vehicle.capacity}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Languages */}
                {selected.languages.length > 0 && (
                  <div className={`${INNER} p-3 mb-3`}>
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-2">
                      <i className="fa-solid fa-globe" /> {isRTL ? 'اللغات' : 'Languages'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selected.languages.map((l, i) => (
                        <span key={i} className="bg-white/15 border border-white/20 text-white/90 text-xs rounded-full px-3 py-1">
                          {isRTL ? (l.nameAr || l.name) : l.name}
                          {l.level && <span className="text-white/50"> · {l.level}</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* About */}
                {selected.bio && (
                  <div className={`${INNER} p-3 mb-3`}>
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-1">
                      <i className="fa-solid fa-circle-info" /> {isRTL ? 'نبذة عني' : 'About Me'}
                    </div>
                    <p className="text-white/85 text-xs leading-relaxed">{selected.bio}</p>
                  </div>
                )}

                {/* Reviews */}
                {selected.reviews.length > 0 && (
                  <div className={`${INNER} p-3`}>
                    <div className="flex items-center gap-2 text-white font-bold text-sm mb-2">
                      <i className="fa-solid fa-star" /> {isRTL ? 'التقييمات' : 'Reviews'}
                    </div>
                    <div className="flex flex-col gap-2">
                      {selected.reviews.slice(0, 5).map((r, i) => (
                        <div key={r.id ?? i} className="flex gap-2">
                          <div className="w-8 h-8 rounded-full bg-white/15 overflow-hidden flex items-center justify-center shrink-0">
                            <AuthImage src={r.image} alt="" className="w-full h-full object-cover"
                              placeholder={<i className="fa-solid fa-user text-white/60 text-xs" />} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-white text-xs font-bold truncate">{r.name}</span>
                              {r.rating > 0 && <Stars value={r.rating} />}
                              {r.createdAt && <span className="text-white/50 text-[10px]">{timeAgo(r.createdAt)}</span>}
                            </div>
                            {r.comment && <p className="text-white/80 text-[11px] leading-relaxed">{r.comment}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              onClick={() => openBooking(selected)}
              className={`w-full mt-4 ${BTN_GRADIENT} rounded-full py-2.5 text-sm`}
            >
              {isRTL ? 'اختيار وحجز' : 'Select & Book'}
            </button>
          </div>
        </div>
      )}

      {/* Booking dialog */}
      {view === 'booking' && selected && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4" onClick={() => setView('list')}>
          <div
            className="relative w-full max-w-md max-h-[88vh] overflow-y-auto rounded-[24px] bg-linear-to-b from-[#5D7BA0] to-[#3c5573] border border-white/20 shadow-2xl scrollbar-thumb-only p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setView('list')}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/30 border border-white/30 flex items-center justify-center text-white hover:bg-black/50 transition"
            >
              <i className="fa-solid fa-xmark" />
            </button>

            {/* Provider mini header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-white/15 border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                <AuthImage src={selected.image} alt="" className="w-full h-full object-cover"
                  placeholder={<i className="fa-solid fa-user text-white/60" />} />
              </div>
              <div>
                <div className="text-white font-bold text-sm">{selected.name}</div>
                <div className="flex items-center gap-2">
                  <Stars value={selected.rating} />
                  {pickRate(selected) != null && (
                    <span className="text-white/80 text-xs font-semibold">${pickRate(selected)} {rateUnit(serviceCode, isRTL)}</span>
                  )}
                </div>
              </div>
            </div>

            <h3 className="text-white font-bold text-base mb-3">{isRTL ? 'تفاصيل الحجز' : 'Booking Details'}</h3>

            {bookingDone ? (
              <div className="text-center py-8">
                <i className="fa-solid fa-circle-check text-green-300 text-4xl mb-3" />
                <p className="text-white font-semibold">{isRTL ? 'تم إرسال طلب الحجز بنجاح!' : 'Your booking request was sent!'}</p>
                <button onClick={onClose} className={`mt-5 px-8 ${BTN_GRADIENT} rounded-full py-2 text-sm`}>
                  {isRTL ? 'تم' : 'Done'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-white/85 text-xs font-medium flex items-center gap-1">
                      <i className="fa-regular fa-calendar" /> {isRTL ? 'التاريخ' : 'Date'} *
                    </span>
                    <input type="date" required value={form.date} onChange={setField('date')}
                      className="bg-white/10 border border-white/25 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-white/60 [color-scheme:dark]" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-white/85 text-xs font-medium flex items-center gap-1">
                      <i className="fa-regular fa-clock" /> {isRTL ? 'الوقت' : 'Time'} *
                    </span>
                    <input type="time" required value={form.time} onChange={setField('time')}
                      className="bg-white/10 border border-white/25 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-white/60 [color-scheme:dark]" />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-white/85 text-xs font-medium flex items-center gap-1">
                    <i className="fa-solid fa-users" /> {isRTL ? 'عدد الأشخاص' : 'Number of People'} *
                  </span>
                  <input type="number" min="1" required value={form.people} onChange={setField('people')}
                    placeholder={isRTL ? 'أدخل عدد الأشخاص' : 'Enter a number of people'}
                    className="bg-white/10 border border-white/25 rounded-lg px-3 py-2 text-white text-sm placeholder-white/40 outline-none focus:border-white/60" />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-white/85 text-xs font-medium flex items-center gap-1">
                    <i className="fa-regular fa-hourglass-half" />{' '}
                    {isDriver
                      ? (isRTL ? 'المدة (يوم)' : 'Duration (day)')
                      : (isRTL ? 'المدة (ساعة)' : 'Duration (hour)')} *
                  </span>
                  <input type="number" min="1" required value={form.duration} onChange={setField('duration')}
                    placeholder={isDriver
                      ? (isRTL ? 'أدخل عدد الأيام' : 'Enter Number of days')
                      : (isRTL ? 'أدخل عدد الساعات' : 'Enter Number of hour')}
                    className="bg-white/10 border border-white/25 rounded-lg px-3 py-2 text-white text-sm placeholder-white/40 outline-none focus:border-white/60" />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-white/85 text-xs font-medium flex items-center gap-1">
                    <i className="fa-regular fa-note-sticky" /> {isRTL ? 'ملاحظات إضافية' : 'Additional Notes'}
                  </span>
                  <textarea rows={3} value={form.notes} onChange={setField('notes')}
                    placeholder={isRTL ? 'أضف أي ملاحظات أو متطلبات خاصة...' : 'Add any notes or special requirement...'}
                    className="bg-white/10 border border-white/25 rounded-lg px-3 py-2 text-white text-sm placeholder-white/40 outline-none focus:border-white/60 resize-none" />
                </label>

                <PickupPicker
                  value={{ lat: form.pickupLat, lng: form.pickupLng }}
                  onChange={({ lat, lng }) => setForm((f) => ({ ...f, pickupLat: lat, pickupLng: lng }))}
                  isRTL={isRTL}
                />

                {bookingError && <p className="text-red-300 text-xs">{bookingError}</p>}

                <button type="submit" disabled={isBooking}
                  className={`mt-1 ${BTN_GRADIENT} rounded-full py-2.5 text-sm disabled:opacity-50 flex justify-center items-center gap-2`}>
                  {isBooking ? <i className="fa-solid fa-spinner animate-spin" /> : null}
                  {isRTL ? 'تأكيد الحجز' : 'Confirm Booking'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
