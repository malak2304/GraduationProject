import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import Footer from '../../components/Footer/Footer';
import { buildImageUrl, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { useNotifications } from '../../context/NotificationsContext';
import {
  getDashboardOverview, getProviderProfile, toggleAvailability, getProviderBookings, mapBooking,
  acceptBooking, rejectBooking, providerFullName, durationLabel,
} from './providerApi';

/* Fallback service label from the chosen service when the overview is unavailable. */
const SERVICE_LABEL = {
  GUIDE:      { en: 'Tour Guide', ar: 'مرشد سياحي' },
  DRIVER:     { en: 'Driver',     ar: 'سائق'        },
  TRANSLATOR: { en: 'Translator', ar: 'مترجم'       },
};

/* Read the availability flag under whatever name the backend uses; returns a
   boolean, or null when the object carries no availability field at all. */
const readAvailable = (obj) => {
  const v = obj?.isAvailable ?? obj?.available ?? obj?.isOnline ?? obj?.online ?? obj?.availability;
  return v == null ? null : Boolean(v);
};

const Meta = ({ icon, children }) => (
  <span className="flex items-center gap-1.5 text-white/80 text-xs">
    <i className={`${icon} text-white/55 text-[11px]`} />
    {children}
  </span>
);

export default function ProviderHome() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;
  const { unreadCount } = useNotifications();

  const [overview, setOverview] = useState(null);
  const [profile, setProfile] = useState(null);
  const [available, setAvailable] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const [newRequests, setNewRequests] = useState([]);
  const [upcoming, setUpcoming] = useState([]);

  /* ── Keep the page scrollbar on the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  /* ── Profile (always available to a provider) + dashboard overview (needs APPROVED). ── */
  useEffect(() => {
    getProviderProfile(lang)
      .then((data) => {
        setProfile(data);
        // The provider record is the source of truth for availability (same
        // field the admin reads); only apply it when actually present.
        const a = readAvailable(data);
        if (a != null) setAvailable(a);
      })
      .catch((err) => console.warn('Provider profile error:', err.message));

    getDashboardOverview(lang)
      .then((data) => {
        setOverview(data);
        const a = readAvailable(data);
        if (a != null) setAvailable(a);
      })
      .catch((err) => console.warn('Dashboard overview error:', err.message));
  }, [lang]);

  /* ── Bookings (split into new / upcoming) ── */
  const loadBookings = useCallback(() => {
    getProviderBookings(lang)
      .then((list) => {
        const mapped = list.map((b) => mapBooking(b, lang));
        setNewRequests(mapped.filter((b) => b.status === 'pending'));
        setUpcoming(mapped.filter((b) => b.status === 'accepted' || b.status === 'waiting'));
      })
      .catch((err) => console.warn('Provider bookings error:', err.message));
  }, [lang]);

  useEffect(() => { loadBookings(); }, [loadBookings]);

  const [acting, setActing] = useState(null); // bookingId currently accept/reject-ing

  const respond = async (fn, id) => {
    if (acting) return;
    setActing(id);
    try {
      await fn(lang, id);
      loadBookings();
    } catch (err) {
      console.warn('Booking action error:', err.message);
    } finally {
      setActing(null);
    }
  };

  const handleToggle = async () => {
    if (toggling) return;
    const next = !available;
    setAvailable(next);           // optimistic
    setToggling(true);
    setToggleError('');
    try {
      const res = await toggleAvailability(lang);
      // Trust the server's returned state so the UI can't drift out of sync.
      const a = readAvailable(res);
      if (a != null) setAvailable(a);
    } catch (err) {
      setAvailable(!next);        // revert on failure
      setToggleError(isRTL
        ? 'تعذّر تغيير الحالة حالياً. حاول لاحقاً.'
        : "Couldn't change status right now. Please try again later.");
      // Keep the real server response in the console for debugging.
      console.warn('Toggle availability error:', err.response?.status, err.response?.data || err.message);
    } finally {
      setToggling(false);
    }
  };

  const serviceFallback = SERVICE_LABEL[(localStorage.getItem('providerService') || '').toUpperCase()];
  const fullName = overview?.fullName || providerFullName(profile);
  const firstName = fullName.split(' ')[0] || localStorage.getItem('firstName') || '';
  const serviceName = (isRTL ? overview?.serviceNameAr : overview?.serviceNameEn)
    || (serviceFallback ? (isRTL ? serviceFallback.ar : serviceFallback.en) : '');
  const avatar = buildImageUrl(overview?.providerImgUrl || profile?.providerImgUrl);
  const rating = overview?.averageRating ?? profile?.averageRating ?? 0;
  const reviews = overview?.totalReviews ?? profile?.totalReviews ?? 0;
  const bookings = overview?.totalBookings ?? 0;

  return (
    <div
      className={`min-h-screen flex flex-col relative ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Background */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-50 scale-105" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      <div className={`relative z-10 flex-grow ${isRTL ? 'nav-reactive-right' : 'nav-reactive'}`}>
        <div className="px-10 py-8 flex flex-col gap-6 max-w-5xl mx-auto">

          {/* Top bar */}
          <div className="flex items-center justify-between">
            <span className="text-white/80 text-sm">
              {t('providerHome.greeting', { name: firstName })}
            </span>
            <button
              onClick={() => navigate('/provider/notifications')}
              className="relative w-10 h-10 rounded-full border-2 border-white/30 bg-white/10 flex items-center justify-center hover:border-white/60 transition"
              aria-label={isRTL ? 'الإشعارات' : 'Notifications'}
            >
              <i className="fa-regular fa-bell text-white text-base" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border border-[#1d2740]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* Profile summary card */}
          <div className="flex items-center gap-4 p-4 rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-lg">
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white/30 bg-white/10 flex items-center justify-center shrink-0">
              <AuthImage
                src={avatar}
                alt="profile"
                className="w-full h-full object-cover"
                placeholder={<i className="fa-solid fa-user text-white text-2xl" />}
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-white font-bold text-lg leading-tight">{fullName || '—'}</h3>
              <p className="text-white/60 text-sm">{serviceName || ''}</p>
            </div>
            <span className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-white text-sm">
              <span className={`w-2 h-2 rounded-full ${available ? 'bg-green-400' : 'bg-white/40'}`} />
              {available ? t('providerHome.online') : t('providerHome.offline')}
            </span>
          </div>

          {/* Overview */}
          <div>
            <h2 className="flex items-center gap-2 text-white/80 text-sm font-semibold mb-2">
              <i className="fa-regular fa-rectangle-list" /> {t('providerHome.overview')}
            </h2>
            <div className="grid grid-cols-3 rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-lg overflow-hidden">
              <Stat value={<><i className="fa-solid fa-star text-amber-400 text-sm me-1" />{Number(rating).toFixed(1)}</>} label={t('providerHome.rating')} divider />
              <Stat value={reviews} label={t('providerHome.review')} divider />
              <Stat value={bookings} label={t('providerHome.booking')} />
            </div>
          </div>

          {/* Availability toggle */}
          <div>
            <div className="flex items-center justify-between p-4 rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-lg">
              <div>
                <p className="flex items-center gap-2 text-white font-semibold text-sm">
                  <i className="fa-regular fa-circle-check text-white/70" /> {t('providerHome.available')}
                </p>
                <p className="text-white/55 text-xs mt-0.5">{t('providerHome.toggleAvailable')}</p>
              </div>
              <Toggle on={available} onClick={handleToggle} />
            </div>
            {toggleError && <p className="text-red-300 text-xs mt-2 px-1">{toggleError}</p>}
          </div>

          {/* New Requests */}
          <Section title={`${t('providerHome.newRequest')} (${newRequests.length})`} icon="fa-solid fa-user-plus">
            {newRequests.length === 0 ? (
              <Empty text={t('providerHome.noNewRequests')} />
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                {newRequests.map((req) => (
                  <RequestCard key={req.id} req={req} isRTL={isRTL} t={t}
                    actions={(
                      <div className="flex gap-2 mt-1">
                        <button
                          disabled={acting === req.id}
                          onClick={() => respond(acceptBooking, req.id)}
                          className="flex-1 rounded-lg py-1.5 text-sm font-semibold text-white bg-[#3f9b6b]/80 hover:bg-[#3f9b6b] transition disabled:opacity-50"
                        >
                          {t('providerHome.accept')}
                        </button>
                        <button
                          disabled={acting === req.id}
                          onClick={() => respond(rejectBooking, req.id)}
                          className="flex-1 rounded-lg py-1.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition disabled:opacity-50"
                        >
                          {t('providerHome.reject')}
                        </button>
                      </div>
                    )}
                  />
                ))}
              </div>
            )}
          </Section>

          {/* Upcoming */}
          <Section title={`${t('providerHome.upcoming')} (${upcoming.length})`} icon="fa-solid fa-calendar-check">
            {upcoming.length === 0 ? (
              <Empty text={t('providerHome.noUpcoming')} />
            ) : (
              <div className="flex flex-col gap-4 max-w-3xl">
                {upcoming.map((req) => (
                  <RequestCard key={req.id} req={req} isRTL={isRTL} t={t} wide
                    actions={(
                      <>
                        {req.status === 'waiting' && (
                          <p className="flex items-center gap-2 text-amber-300 text-xs mt-1">
                            <i className="fa-regular fa-clock" /> {t('providerHome.waitingConfirmation')}
                          </p>
                        )}
                        <button
                          onClick={() => navigate(`/provider/requests/${req.id}`, { state: { trip: req } })}
                          className="mt-2 rounded-lg py-2 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition"
                        >
                          {t('providerHome.requestDetails')}
                        </button>
                      </>
                    )}
                  />
                ))}
              </div>
            )}
          </Section>

        </div>
      </div>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}

function Stat({ value, label, divider }) {
  return (
    <div className={`flex flex-col items-center justify-center py-5 ${divider ? 'border-e border-white/15' : ''}`}>
      <span className="text-white font-bold text-lg">{value}</span>
      <span className="text-white/55 text-xs mt-0.5">{label}</span>
    </div>
  );
}

function Toggle({ on, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-12 h-7 rounded-full p-1 transition-colors ${on ? 'bg-[#4B698B]' : 'bg-white/20'}`}
      aria-pressed={on}
    >
      <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5 rtl:-translate-x-5' : ''}`} />
    </button>
  );
}

function Section({ title, icon, children }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-white/80 text-sm font-semibold mb-3">
        <i className={icon} /> {title}
      </h2>
      {children}
    </div>
  );
}

function Empty({ text }) {
  return <p className="text-white/40 text-sm">{text}</p>;
}

function RequestCard({ req, isRTL, t, actions, wide }) {
  return (
    <div className={`flex gap-3 p-3 rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border border-white/15 shadow-lg ${wide ? 'w-full' : 'w-[420px] shrink-0'}`}>
      <div className="w-32 min-h-[120px] rounded-2xl overflow-hidden shrink-0">
        <AuthImage src={req.image} alt={req.placeName} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <h3 className="text-white font-bold text-sm leading-tight">{isRTL ? req.placeNameAr : req.placeName}</h3>
        <p className="flex items-center gap-1.5 text-white/70 text-xs">
          <i className="fa-solid fa-location-dot text-[#E0A88E] text-[11px]" />
          Egypt, {isRTL ? req.governorateAr : req.governorate}
        </p>
        <p className="flex items-center gap-1.5 text-white/80 text-xs">
          <i className="fa-regular fa-user text-white/55 text-[11px]" /> {req.tourist}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5">
          <Meta icon="fa-regular fa-calendar">{req.date}</Meta>
          <Meta icon="fa-regular fa-clock">{req.time}</Meta>
          <span className="text-white/70 text-xs">{durationLabel(req, isRTL)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Meta icon="fa-solid fa-users">{req.people}</Meta>
          <span className="flex items-center gap-1 text-white/80 text-xs">
            <i className="fa-solid fa-dollar-sign text-white/55 text-[11px]" />{req.price}$
          </span>
        </div>
        {actions}
      </div>
    </div>
  );
}
