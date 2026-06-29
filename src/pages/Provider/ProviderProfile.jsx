import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import LogoutModal from '../../components/Modals/LogoutModal';
import { clearAuth } from '../../utils/auth';
import { buildImageUrl } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { getProviderProfile, getMyReviews, providerFullName, getLangs, detectService } from './providerApi';

const CARD = 'rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 shadow-lg';

/** ISO timestamp → "N mins/hours/days ago" (localized count via i18n). */
const minsAgo = (iso) => {
  if (!iso) return 0;
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  return Number.isNaN(diff) ? 0 : Math.max(diff, 0);
};

export default function ProviderProfile() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;
  const [showLogout, setShowLogout] = useState(false);

  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    getProviderProfile(lang).then(setProfile).catch((e) => console.warn('Provider profile error:', e.message));
    getMyReviews(lang).then(setReviews).catch((e) => console.warn('Provider reviews error:', e.message));
  }, [lang]);

  const handleLogout = () => {
    clearAuth();
    localStorage.removeItem('providerStatus');
    localStorage.removeItem('providerService');
    navigate('/login');
  };

  const avatar = buildImageUrl(profile?.providerImgUrl);
  const isDriver = detectService(profile) === 'DRIVER';
  const rate = isDriver ? profile?.ratePerDay : profile?.ratePerHour;
  const rateLabel = isDriver ? t('providerProfile.perDay') : t('providerProfile.perHour');
  const languages = getLangs(profile).map((l) => (isRTL ? l.nameAr : l.nameEn) || l.nameEn || l.languageCode).filter(Boolean);

  // Header rating/count: prefer the server aggregates, but fall back to the
  // loaded reviews so a freshly-added review shows up immediately.
  const reviewCount = profile?.totalReviews || reviews.length;
  const avgRating = profile?.averageRating
    || (reviews.length ? reviews.reduce((s, r) => s + (Number(r.stars) || 0), 0) / reviews.length : 0);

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
          <h1 className="text-2xl font-bold text-white">{t('providerNav.profile')}</h1>
        </div>

        <div className="flex flex-col gap-4 max-w-3xl">
          {/* Identity card */}
          <div className={`${CARD} p-6 relative flex flex-col items-center text-center`}>
            <button
              onClick={() => navigate('/provider/edit-profile')}
              className="absolute top-4 end-4 w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-white/20 transition"
              aria-label="edit"
            >
              <i className="fa-solid fa-pen text-sm" />
            </button>
            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white/30 bg-white/10 flex items-center justify-center mb-3">
              <AuthImage
                src={avatar}
                alt="profile"
                className="w-full h-full object-cover"
                placeholder={<i className="fa-solid fa-user text-white text-4xl" />}
              />
            </div>
            <h2 className="text-white font-bold text-xl">{providerFullName(profile) || '—'}</h2>
            <p className="flex items-center justify-center gap-1.5 text-amber-300 text-sm mt-1">
              <i className="fa-solid fa-star text-[12px]" /> {Number(avgRating).toFixed(1)}
              <span className="text-white/60">({reviewCount} {t('providerProfile.reviews')})</span>
            </p>
            {rate != null && (
              <p className="text-[#E0A88E] font-semibold text-sm mt-1">${rate} {rateLabel}</p>
            )}
          </div>

          {/* Experience */}
          <div className={`${CARD} p-4`}>
            <h3 className="flex items-center gap-2 text-white font-semibold text-sm mb-1">
              <i className="fa-solid fa-award text-white/70" /> {t('providerProfile.experience')}
            </h3>
            <p className="text-white/80 text-sm">{t('providerProfile.yearsExperience', { count: profile?.experienceYears ?? 0 })}</p>
          </div>

          {/* Languages */}
          {languages.length > 0 && (
            <div className={`${CARD} p-4`}>
              <h3 className="flex items-center gap-2 text-white font-semibold text-sm mb-3">
                <i className="fa-solid fa-globe text-white/70" /> {t('providerProfile.languages')}
              </h3>
              <div className="flex flex-wrap gap-2">
                {languages.map((langName, i) => (
                  <span key={i} className="px-4 py-1.5 rounded-lg bg-white/10 border border-white/15 text-white/85 text-xs">
                    {langName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* About me */}
          {profile?.bio && (
            <div className={`${CARD} p-4`}>
              <h3 className="flex items-center gap-2 text-white font-semibold text-sm mb-2">
                <i className="fa-solid fa-circle-info text-white/70" /> {t('providerProfile.aboutMe')}
              </h3>
              <p className="text-white/70 text-sm leading-relaxed">{profile.bio}</p>
            </div>
          )}

          {/* Reviews */}
          <div className={`${CARD} p-4`}>
            <h3 className="flex items-center gap-2 text-white font-semibold text-sm mb-3">
              <i className="fa-regular fa-star text-white/70" /> {t('providerProfile.reviews')}
            </h3>
            {reviews.length === 0 ? (
              <p className="text-white/40 text-sm">{isRTL ? 'لا توجد مراجعات بعد.' : 'No reviews yet.'}</p>
            ) : (
              <div className="flex flex-col gap-4">
                {reviews.map((r) => {
                  const img = buildImageUrl(r.touristImage);
                  return (
                    <div key={r.id}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full overflow-hidden bg-white/15 flex items-center justify-center">
                            <AuthImage src={img} alt="" className="w-full h-full object-cover" placeholder={<i className="fa-solid fa-user text-white/70 text-xs" />} />
                          </div>
                          <span className="text-white font-semibold text-sm">{r.touristName}</span>
                        </div>
                        <span className="text-white/40 text-xs">{t('providerProfile.minsAgo', { count: minsAgo(r.createdAt) })}</span>
                      </div>
                      <div className="flex gap-0.5 mt-1 ms-9">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <i key={s} className={`fa-solid fa-star text-[10px] ${s <= (r.stars || 0) ? 'text-amber-400' : 'text-white/25'}`} />
                        ))}
                      </div>
                      <p className="text-white/65 text-xs mt-1 ms-9">{r.comment}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Logout */}
          <button
            onClick={() => setShowLogout(true)}
            className="flex items-center justify-center gap-2 rounded-2xl py-3 text-white/80 text-sm font-medium bg-white/5 border border-white/15 hover:bg-white/10 transition"
          >
            <i className="fa-solid fa-arrow-right-from-bracket" /> {t('providerProfile.logout')}
          </button>
        </div>
      </div>

      <LogoutModal isOpen={showLogout} onClose={() => setShowLogout(false)} onConfirm={handleLogout} />
    </div>
  );
}
