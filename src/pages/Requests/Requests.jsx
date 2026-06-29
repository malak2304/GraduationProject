import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { getApiHeaders, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { mapBooking, STATUS_META, cancelBooking } from './bookings';

const Meta = ({ icon, children }) => (
  <span className="flex items-center gap-1.5 text-white/80 text-xs">
    <i className={`${icon} text-white/55 text-[11px]`} />
    {children}
  </span>
);

/* Drivers are booked per day, everyone else per hour; fall back to whichever
   value the booking actually carries so we never show a bare "0". */
const durationLabel = (trip, isRTL) => {
  const days = Number(trip.durationDays) || 0;
  const hours = Number(trip.duration) || 0;
  const dayUnit = isRTL ? 'يوم' : 'days';
  const hourUnit = isRTL ? 'ساعات' : 'hours';
  if (trip.isDriver) return days ? `${days} ${dayUnit}` : `${hours} ${hourUnit}`;
  return hours ? `${hours} ${hourUnit}` : `${days} ${dayUnit}`;
};

const TABS = [
  { key: 'all', en: 'All', ar: 'الكل' },
  { key: 'pending', en: 'Pending', ar: 'قيد الانتظار' },
  { key: 'accepted', en: 'Accepted', ar: 'مقبول' },
  { key: 'rejected', en: 'Rejected', ar: 'مرفوض' },
  { key: 'done', en: 'Done', ar: 'مكتمل' },
  { key: 'cancelled', en: 'Cancelled', ar: 'ملغي' },
];

export default function Requests() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [activeTab, setActiveTab] = useState('all');
  const [allTrips, setAllTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  /* ── Tourist bookings ── */
  useEffect(() => {
    const fetchBookings = async () => {
      setIsLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/bookings/tourist/me`, {
          params: { page: 0, size: 100 },
          headers: getApiHeaders(i18n.language, token),
        });
        const payload = res.data?.data ?? res.data;
        const list = Array.isArray(payload) ? payload : (payload?.content || []);
        // mapBooking drops hidden statuses (returns null) → filter them out.
        setAllTrips(list.map((b) => mapBooking(b, i18n.language)).filter(Boolean));
      } catch (err) {
        console.warn('Could not fetch bookings:', err.message);
        setError(isRTL ? 'تعذّر تحميل الرحلات.' : 'Could not load your trips.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchBookings();
  }, [i18n.language, isRTL]);

  const trips = activeTab === 'all'
    ? allTrips
    : allTrips.filter((t) => t.status === activeTab);

  /* ── Cancel a booking, then move it to the Cancelled tab. Throws on failure
        so the card can surface an error. ── */
  const handleCancel = async (id) => {
    await cancelBooking(i18n.language, id);
    setAllTrips((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'cancelled' } : t)));
  };

  return (
    <div
      className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      {/* Content */}
      <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col grow px-10 py-8`}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <h1 className="text-2xl font-bold text-white">{isRTL ? 'رحلتي' : 'My Trip'}</h1>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 mb-6 max-w-3xl">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === tab.key
                ? 'bg-white text-[#2F5585] shadow'
                : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
            >
              {isRTL ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="flex flex-col gap-4 max-w-4xl">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[174px] rounded-3xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="grow flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <i className="fa-solid fa-triangle-exclamation text-white/30 text-3xl" />
            </div>
            <p className="text-white/50">{error}</p>
          </div>
        ) : trips.length === 0 ? (
          <div className="grow flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <i className="fa-solid fa-clipboard-list text-white/30 text-3xl" />
            </div>
            <p className="text-white/50">{isRTL ? 'لا توجد طلبات هنا.' : 'No requests here.'}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4 max-w-4xl">
            {trips.map((trip) => (
              <TripCard key={trip.id} trip={trip} isRTL={isRTL} onCancel={handleCancel} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TripCard({ trip, isRTL, onCancel }) {
  const meta = STATUS_META[trip.status];
  const serviceName = isRTL ? trip.serviceNameAr : trip.serviceName;
  const canCancel = trip.status === 'pending' || trip.status === 'accepted';
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const doCancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      await onCancel(trip.id);
      // success → parent removes this card from the list
    } catch (err) {
      console.warn('Cancel booking error:', err.message);
      setCancelError(isRTL ? 'تعذّر إلغاء الحجز. حاول مرة أخرى.' : 'Could not cancel the booking. Please try again.');
      setCancelling(false);
      setConfirming(false);
    }
  };

  return (
    <div className="flex gap-4 p-3 rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border border-white/15 shadow-lg">
      {/* Image */}
      <div className="w-48 min-h-[150px] rounded-2xl overflow-hidden shrink-0">
        <AuthImage src={trip.image} alt={trip.placeName} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <h3 className="text-white font-bold text-base leading-tight">{isRTL ? trip.placeNameAr : trip.placeName}</h3>
        <p className="flex items-center gap-1.5 text-white/70 text-xs">
          <i className="fa-solid fa-location-dot text-[#E0A88E] text-[11px]" />
          Egypt, {isRTL ? trip.governorateAr : trip.governorate}
        </p>
        {trip.provider && (
          <div>
            <p className="flex items-center gap-1.5 text-white/80 text-xs">
              <i className="fa-regular fa-user text-white/55 text-[11px]" />
              {trip.provider}
            </p>
            {trip.phone && (
              <p className="flex items-center gap-1.5 text-white/60 text-xs mt-1">
                <i className="fa-solid fa-phone text-white/55 text-[11px]" />
                {trip.phone}
              </p>
            )}
          </div>
        )}
        {serviceName && (
          <p className="flex items-center gap-1.5 text-white/80 text-xs">
            <i className="fa-solid fa-briefcase text-white/55 text-[11px]" />
            <span className="text-white/60">{isRTL ? 'الخدمة:' : 'Service:'}</span>
            <span className="font-medium">{serviceName}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-0.5">
          <Meta icon="fa-regular fa-calendar">{trip.date}</Meta>
          <Meta icon="fa-regular fa-clock">{trip.time}</Meta>
          <span className="text-white/70 text-xs">{durationLabel(trip, isRTL)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <Meta icon="fa-solid fa-users">{trip.people}</Meta>
          <span className="flex items-center gap-1 text-white/80 text-xs">
            <i className="fa-solid fa-dollar-sign text-white/55 text-[11px]" />{trip.price}$
          </span>
        </div>

        <div className="flex items-center gap-2 mt-0.5">
          <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
          <span className={`text-xs font-medium ${meta.text}`}>{isRTL ? meta.ar : meta.en}</span>
        </div>

        {trip.responseMessage && (
          <div className="flex items-start gap-1.5 mt-1 p-2 rounded-xl bg-white/5 border border-white/10">
            <i className="fa-solid fa-comment-dots text-[#E0A88E] text-[11px] mt-0.5 shrink-0" />
            <p className="text-white/80 text-xs leading-relaxed">
              <span className="text-white/55">{isRTL ? 'رسالة مقدم الخدمة: ' : 'Provider message: '}</span>
              {trip.responseMessage}
            </p>
          </div>
        )}

        {canCancel && (
          <div className="mt-2">
            {!confirming ? (
              <button
                onClick={() => setConfirming(true)}
                className="self-start rounded-full px-4 py-2 text-xs font-semibold text-white bg-[#c0564b] hover:bg-[#a8453c] transition"
              >
                <i className="fa-solid fa-xmark me-1.5" />
                {isRTL ? 'إلغاء الحجز' : 'Cancel Booking'}
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white/80 text-xs">{isRTL ? 'هل أنت متأكد؟' : 'Are you sure?'}</span>
                <button
                  onClick={doCancel}
                  disabled={cancelling}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-white bg-[#c0564b] hover:bg-[#a8453c] transition disabled:opacity-60"
                >
                  {cancelling
                    ? (isRTL ? 'جاري الإلغاء...' : 'Cancelling...')
                    : (isRTL ? 'نعم، إلغاء' : 'Yes, cancel')}
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={cancelling}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 transition disabled:opacity-60"
                >
                  {isRTL ? 'تراجع' : 'No'}
                </button>
              </div>
            )}
            {cancelError && <p className="text-red-300 text-xs mt-1.5">{cancelError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
