import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import PickupMapModal from '../../components/PickupMapModal/PickupMapModal';
import { acceptBooking, rejectBooking, durationLabel } from './providerApi';

const CARD = 'rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border border-white/15 shadow-lg';

const Row = ({ icon, label, value }) => (
  <div className="flex items-center gap-2 text-white/85 text-sm py-1.5">
    <i className={`${icon} text-white/60 w-4 text-center`} />
    <span className="text-white/60">{label}:</span>
    <span className="font-medium">{value}</span>
  </div>
);

export default function ProviderRequestDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const trip = location.state?.trip || null;
  const hasPickup = trip?.pickupLat != null && trip?.pickupLng != null;

  const respond = async (fn) => {
    if (submitting || !trip) return;
    setSubmitting(true);
    try {
      await fn(lang, trip.id, message);
      navigate('/provider/requests');
    } catch (err) {
      console.warn('Booking action error:', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  // The booking is passed via navigation state; a hard refresh loses it.
  if (!trip) {
    return (
      <div className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="absolute inset-0 z-0">
          <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
          <div className="absolute inset-0 bg-black/55" />
        </div>
        <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col grow items-center justify-center gap-4 px-10 py-8`}>
          <p className="text-white/60">{isRTL ? 'تعذّر عرض تفاصيل الطلب.' : 'Request details are unavailable.'}</p>
          <button
            onClick={() => navigate('/provider/requests')}
            className="rounded-lg px-5 py-2 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition"
          >
            {t('providerNav.requests')}
          </button>
        </div>
      </div>
    );
  }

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
          <h1 className="text-2xl font-bold text-white">{t('providerRequest.title')}</h1>
        </div>

        <div className="flex flex-col gap-4 max-w-2xl">
          {/* Place */}
          <div className={`${CARD} p-3 flex items-center gap-4`}>
            <div className="w-32 h-20 rounded-2xl overflow-hidden shrink-0">
              <AuthImage src={trip.image} alt={trip.placeName} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="text-white font-bold text-lg">{isRTL ? trip.placeNameAr : trip.placeName}</h3>
              <p className="flex items-center gap-1.5 text-white/70 text-xs mt-1">
                <i className="fa-solid fa-location-dot text-[#E0A88E] text-[11px]" />
                Egypt, {isRTL ? trip.governorateAr : trip.governorate}
              </p>
            </div>
          </div>

          {/* Tourist */}
          <div className={`${CARD} p-4`}>
            <h4 className="flex items-center gap-2 text-white font-bold text-sm mb-3">
              <i className="fa-regular fa-user text-white/70" /> {t('providerRequest.tourist')}
            </h4>
            <p className="text-white/85 text-sm">{trip.tourist || '—'}</p>
            {trip.phone && trip.notes && (
              <p className="flex items-center gap-2 text-white/60 text-sm mt-1">
                <i className="fa-solid fa-phone text-white/55 text-[11px]" />
                <span>{t('providerRequest.phoneNumber')}:</span>
                <span className="font-medium">{trip.phone}</span>
              </p>
            )}
            <h4 className="flex items-center gap-2 text-white font-bold text-sm mb-2">
              <i className="fa-regular fa-calendar text-white/70" /> {t('providerRequest.title')}
            </h4>

            <Row icon="fa-regular fa-calendar" label={t('providerRequest.date')} value={trip.dateFull || trip.date} />
            <Row icon="fa-regular fa-clock" label={t('providerRequest.time')} value={trip.time} />
            <Row icon="fa-solid fa-users" label={t('providerRequest.numberOfPeople')} value={trip.people} />
            <Row icon="fa-regular fa-clock" label={t('providerRequest.duration')} value={durationLabel(trip, isRTL)} />
            <Row icon="fa-solid fa-dollar-sign" label={isRTL ? 'الإجمالي' : 'Total'} value={`${trip.price}$`} />

            {/* Pickup location — opens a map modal with the tourist's chosen point. */}
            {hasPickup && (
              <button
                onClick={() => setShowMap(true)}
                className="mt-3 flex items-center gap-2 rounded-xl bg-[#4B698B]/30 hover:bg-[#4B698B]/50 border border-[#4B698B]/50 px-4 py-2.5 text-white text-sm font-semibold transition"
              >
                <i className="fa-solid fa-map-location-dot text-[#E0A88E]" />
                {isRTL ? 'عرض مكان الاستلام على الخريطة' : 'View pickup location on map'}
              </button>
            )}

            {/* Free-text note the tourist sent with the request. */}
            {trip.notes && (
              <div className="mt-3 rounded-xl bg-white/5 border border-white/15 px-3 py-2.5">
                <p className="flex items-center gap-2 text-white/60 text-xs mb-1">
                  <i className="fa-regular fa-note-sticky text-white/60" /> {t('providerRequest.additionalNotes')}
                </p>
                <p className="text-white/90 text-sm whitespace-pre-wrap wrap-break-word">{trip.notes}</p>
              </div>
            )}

            {/* Add a message — only while the request can still be acted on
                (hidden once the booking is completed). */}
            {trip.status !== 'done' && (
              <div className="mt-3">
                <label className="flex items-center gap-2 text-white/85 text-sm mb-1.5">
                  <i className="fa-regular fa-comment text-white/60" /> {t('providerRequest.addMessage')}:
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t('providerRequest.writePlaceholder')}
                  rows={3}
                  className="w-full rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-white text-sm placeholder-white/40 outline-none focus:border-white/40 transition resize-none"
                />
              </div>
            )}
          </div>

          {/* Actions */}
          {trip.status === 'pending' && (
            <div className="flex gap-3">
              <button
                disabled={submitting}
                onClick={() => respond(acceptBooking)}
                className="flex-1 rounded-xl py-3 text-sm font-semibold text-white bg-[#3f9b6b]/80 hover:bg-[#3f9b6b] transition disabled:opacity-50"
              >
                {t('providerRequest.accept')}
              </button>
              <button
                disabled={submitting}
                onClick={() => respond(rejectBooking)}
                className="flex-1 rounded-xl py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition disabled:opacity-50"
              >
                {t('providerRequest.reject')}
              </button>
            </div>
          )}
        </div>
      </div>

      {showMap && hasPickup && (
        <PickupMapModal
          lat={trip.pickupLat}
          lng={trip.pickupLng}
          isRTL={isRTL}
          onClose={() => setShowMap(false)}
        />
      )}
    </div>
  );
}
