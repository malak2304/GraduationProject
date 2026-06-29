import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import PickupMapModal from '../../components/PickupMapModal/PickupMapModal';
import { getProviderBookings, mapBooking, completeBooking, durationLabel } from './providerApi';

const TABS = [
  { key: 'all',      en: 'All',      ar: 'الكل'         },
  { key: 'pending',  en: 'Pending',  ar: 'قيد الانتظار' },
  { key: 'accepted', en: 'Accepted', ar: 'مقبول'        },
  { key: 'rejected', en: 'Rejected', ar: 'مرفوض'        },
  { key: 'done',     en: 'Done',     ar: 'مكتمل'        },
  { key: 'cancelled',en: 'Cancelled',ar: 'ملغي'         },
];

const Meta = ({ icon, children }) => (
  <span className="flex items-center gap-1.5 text-white/80 text-xs">
    <i className={`${icon} text-white/55 text-[11px]`} />{children}
  </span>
);

/* Status badge: label + colour per booking UI status. */
const STATUS_BADGE = {
  pending:   { en: 'Pending',   ar: 'قيد الانتظار',    cls: 'bg-amber-400/15 text-amber-200 border-amber-300/30'     },
  accepted:  { en: 'Accepted',  ar: 'مقبول',           cls: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30' },
  rejected:  { en: 'Rejected',  ar: 'مرفوض',           cls: 'bg-red-400/15 text-red-200 border-red-300/30'           },
  done:      { en: 'Completed', ar: 'مكتمل',           cls: 'bg-sky-400/15 text-sky-200 border-sky-300/30'           },
  waiting:   { en: 'Awaiting Confirmation', ar: 'بانتظار التأكيد', cls: 'bg-purple-400/15 text-purple-200 border-purple-300/30' },
  cancelled: { en: 'Cancelled', ar: 'ملغي',            cls: 'bg-white/10 text-white/60 border-white/20'              },
};

const StatusBadge = ({ status, isRTL }) => {
  const meta = STATUS_BADGE[status];
  if (!meta) return null;
  return (
    <span className={`shrink-0 self-start rounded-lg px-3 py-1 text-[11px] font-semibold border ${meta.cls}`}>
      {isRTL ? meta.ar : meta.en}
    </span>
  );
};

export default function ProviderRequests() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;

  const [activeTab, setActiveTab] = useState('all');
  const [allTrips, setAllTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [completing, setCompleting] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [mapTrip, setMapTrip] = useState(null);   // booking whose pickup map is open

  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  const load = useCallback(() => {
    setIsLoading(true);
    getProviderBookings(lang)
      .then((list) => setAllTrips(list.map((b) => mapBooking(b, lang))))
      .catch((err) => console.warn('Provider bookings error:', err.message))
      .finally(() => setIsLoading(false));
  }, [lang]);

  useEffect(() => { load(); }, [load]);

  const handleComplete = async () => {
    if (!completing || submitting) return;
    setSubmitting(true);
    try {
      await completeBooking(lang, completing.id);
      setCompleting(null);
      load();
    } catch (err) {
      console.warn('Complete booking error:', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const trips = activeTab === 'all' ? allTrips : allTrips.filter((tr) => tr.status === activeTab);

  return (
    <div className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0 z-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col grow px-10 py-8`}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <h1 className="text-2xl font-bold text-white">{t('providerNav.requests')}</h1>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 mb-6 max-w-3xl">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === tab.key ? 'bg-white text-[#2F5585] shadow' : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {isRTL ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="flex flex-col gap-4 max-w-4xl">
            {[1, 2, 3].map((i) => <div key={i} className="h-[174px] rounded-3xl bg-white/5 animate-pulse" />)}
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
              <div key={trip.id} className="flex gap-4 p-3 rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border border-white/15 shadow-lg">
                <div className="w-48 min-h-[150px] rounded-2xl overflow-hidden shrink-0">
                  <AuthImage src={trip.image} alt={trip.placeName} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-white font-bold text-base leading-tight">{isRTL ? trip.placeNameAr : trip.placeName}</h3>
                    <StatusBadge status={trip.status} isRTL={isRTL} />
                  </div>
                  <p className="flex items-center gap-1.5 text-white/70 text-xs">
                    <i className="fa-solid fa-location-dot text-[#E0A88E] text-[11px]" />
                    Egypt, {isRTL ? trip.governorateAr : trip.governorate}
                  </p>
                  <p className="flex items-center gap-1.5 text-white/80 text-xs">
                    <i className="fa-regular fa-user text-white/55 text-[11px]" />{trip.tourist}
                  </p>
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

                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => navigate(`/provider/requests/${trip.id}`, { state: { trip } })}
                      className="rounded-lg px-4 py-2 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition"
                    >
                      {t('providerHome.requestDetails')}
                    </button>
                    {trip.status === 'accepted' && (
                      <button
                        onClick={() => setCompleting(trip)}
                        className="rounded-lg px-4 py-2 text-sm font-semibold text-white bg-[#3f9b6b]/80 hover:bg-[#3f9b6b] transition"
                      >
                        {t('providerHome.complete')}
                      </button>
                    )}
                    {trip.pickupLat != null && trip.pickupLng != null && (
                      <button
                        onClick={() => setMapTrip(trip)}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-white bg-[#4B698B]/40 hover:bg-[#4B698B]/60 border border-[#4B698B]/50 transition"
                        aria-label={isRTL ? 'مكان الاستلام' : 'Pickup location'}
                        title={isRTL ? 'مكان الاستلام' : 'Pickup location'}
                      >
                        <i className="fa-solid fa-map-location-dot text-[#E0A88E]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Complete tour modal (action endpoint pending) */}
      {completing && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCompleting(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#965C3F]/60 via-white/10 to-[#4B698B]/70 backdrop-blur-2xl border border-white/15 p-6 shadow-2xl text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-4">
              <i className="fa-solid fa-circle-check text-emerald-300 text-3xl" />
            </div>
            <h3 className="text-white font-bold text-lg">{t('providerProfile.completeTourTitle')}</h3>
            <p className="text-white/65 text-sm mt-2 mb-5">{t('providerProfile.completeTourMessage')}</p>
            <div className="flex flex-col gap-3">
              <button onClick={handleComplete} disabled={submitting}
                className="rounded-full py-3 text-white text-sm font-semibold bg-gradient-to-r from-[#4B698B] to-[#2F5585] hover:scale-[1.01] transition disabled:opacity-50">
                {submitting ? <i className="fa-solid fa-spinner animate-spin" /> : t('providerProfile.sendRequest')}
              </button>
              <button onClick={() => setCompleting(null)}
                className="rounded-full py-3 text-white/80 text-sm font-medium bg-white/5 border border-white/15 hover:bg-white/10 transition">
                {t('providerProfile.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {mapTrip && (
        <PickupMapModal
          lat={mapTrip.pickupLat}
          lng={mapTrip.pickupLng}
          isRTL={isRTL}
          onClose={() => setMapTrip(null)}
        />
      )}
    </div>
  );
}
