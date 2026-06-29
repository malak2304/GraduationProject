import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { getEarningsStats, getProviderBookings, mapBooking } from './providerApi';

const money = (v) => `EGP ${Number(v ?? 0).toLocaleString()}`;

export default function ProviderEarnings() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;

  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      getEarningsStats(lang).catch(() => null),
      // History = completed tours (no dedicated history endpoint yet).
      getProviderBookings(lang, 'COMPLETED').catch(() => []),
    ])
      .then(([s, completed]) => {
        setStats(s);
        setHistory(completed.map((b) => mapBooking(b, lang)));
      })
      .finally(() => setIsLoading(false));
  }, [lang]);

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
          <h1 className="text-2xl font-bold text-white">{t('providerEarnings.title')}</h1>
        </div>

        <div className="flex flex-col gap-5 max-w-4xl">
          {/* Total earnings */}
          <div className="flex items-center gap-4 p-5 rounded-3xl bg-gradient-to-r from-[#4B698B]/70 to-[#2F5585]/70 backdrop-blur-md border border-white/15 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
              <i className="fa-solid fa-wallet text-white text-xl" />
            </div>
            <div>
              <p className="text-white/70 text-sm">{t('providerEarnings.totalEarnings')}</p>
              <p className="text-white font-bold text-2xl">{money(stats?.totalEarnings)}</p>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="grid grid-cols-2 gap-3">
              <MiniStat icon="fa-regular fa-calendar" label={t('providerEarnings.thisWeek')} value={money(stats?.weeklyEarnings)} />
              <MiniStat icon="fa-regular fa-calendar-days" label={t('providerEarnings.thisMonth')} value={money(stats?.monthlyEarnings)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <MiniStat icon="fa-solid fa-circle-check" label={t('providerEarnings.completedTour')} value={stats?.completedToursCount ?? 0} />
              <MiniStat icon="fa-solid fa-circle-xmark" label={t('providerEarnings.cancelledTour')} value={stats?.cancelledToursCount ?? 0} />
            </div>
          </div>

          {/* History */}
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-lg p-4">
            <h2 className="text-white font-semibold text-sm mb-3">{t('providerEarnings.history')}</h2>
            {isLoading ? (
              <div className="flex flex-col gap-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />)}
              </div>
            ) : history.length === 0 ? (
              <p className="text-white/40 text-sm py-6 text-center">{t('providerEarnings.noHistory')}</p>
            ) : (
              <div className="flex flex-col gap-3 max-h-[420px] overflow-y-auto scrollbar-hide">
                {history.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-2 rounded-2xl bg-white/5 border border-white/10">
                    <div className="w-16 h-14 rounded-xl overflow-hidden shrink-0">
                      <AuthImage src={item.image} alt={item.placeName} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-white font-semibold text-sm truncate">{isRTL ? item.placeNameAr : item.placeName}</h3>
                      <p className="text-white/55 text-xs">{item.tourist}</p>
                      <p className="text-white/45 text-xs">{item.date}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-white font-semibold text-sm">{Number(item.price).toLocaleString()} EGP</span>
                      <i className="fa-solid fa-circle-check text-emerald-400" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value }) {
  return (
    <div className="flex flex-col gap-1 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
      <i className={`${icon} text-white/60 text-sm`} />
      <span className="text-white/55 text-xs">{label}</span>
      <span className="text-white font-bold text-base">{value}</span>
    </div>
  );
}
