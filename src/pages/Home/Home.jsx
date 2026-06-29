import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import Footer from '../../components/Footer/Footer';
import SearchModal from '../../components/SearchModal/SearchModal';
import AuthImage from '../../components/AuthImage/AuthImage';
import { useNotifications } from '../../context/NotificationsContext';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import {
  getApiHeaders,
  extractPlacesList,
  mapPlaceSummary,
  buildImageUrl,
  DEFAULT_PLACE_IMAGE,
} from '../../utils/placeApi';

/* Fallback list (with FontAwesome icons) used only if /categories fails. */
const CATEGORIES = [
  { id: 1, nameEn: 'Historical &\nArchaeological', nameAr: 'تاريخي وأثري', icon: 'fa-solid fa-landmark' },
  { id: 2, nameEn: 'Religious', nameAr: 'ديني', icon: 'fa-solid fa-moon' },
  { id: 3, nameEn: 'Entertainment', nameAr: 'ترفيهي', icon: 'fa-solid fa-sun' },
  { id: 4, nameEn: 'Nature', nameAr: 'طبيعي', icon: 'fa-solid fa-tree' },
];

export default function Home() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [popularPlaces, setPopularPlaces] = useState([]);
  const [isLoadingPopular, setIsLoadingPopular] = useState(true);
  const [recommended, setRecommended] = useState([]);
  const [isLoadingRec, setIsLoadingRec] = useState(true);
  const [favorites, setFavorites] = useState([]);
  const [userName, setUserName] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [categories, setCategories] = useState(CATEGORIES);
  const { unreadCount } = useNotifications();

  /* ── Move the page scrollbar to the left in Arabic.
        Set direction on <html> only while this page is mounted; revert on unmount. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  /* ── user info ── */
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const cachedName = localStorage.getItem('firstName');
    const cachedPic = localStorage.getItem('profilePicture');

    // Use cache for instant paint, but always refetch to pick up updates
    // (e.g. a newly uploaded profile picture from Edit Profile).
    if (cachedName) setUserName(cachedName);
    if (cachedPic) setProfilePicture(cachedPic);

    axios
      .get(`${API_BASE_URL}/api/v1/users/me`, {
        headers: getApiHeaders(i18n.language, token),
      })
      .then((res) => {
        const user = res.data?.data || res.data;

        const name = user?.firstName || user?.name || '';
        if (name) { localStorage.setItem('firstName', name); setUserName(name); }

        const rawImage =
          user?.profilePictureUrl || user?.image || user?.imageUrl ||
          user?.profileImage || user?.photo || '';
        if (rawImage) {
          const full = rawImage.startsWith('http')
            ? rawImage
            : `${API_BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
          localStorage.setItem('profilePicture', full);
          setProfilePicture(full);
        }
      })
      .catch(() => { });
  }, [i18n.language]);

  /* ── categories (same source as Tour Preferences, so new ones show here) ── */
  useEffect(() => {
    const token = localStorage.getItem('token');
    axios
      .get(`${API_BASE_URL}/api/v1/categories`, { headers: getApiHeaders(i18n.language, token) })
      .then((res) => {
        const data = res.data?.data || res.data || [];
        const mapped = (Array.isArray(data) ? data : []).map((c) => ({
          id: c.id ?? c.categoryId,
          nameEn: c.nameEn || c.name || '',
          nameAr: c.nameAr || c.nameEn || c.name || '',
          iconUrl: buildImageUrl(c.iconUrl || c.icon || c.imageUrl),
        }));
        if (mapped.length > 0) setCategories(mapped);
      })
      .catch(() => { /* keep the fallback list */ });
  }, [i18n.language]);

  /* ── most popular ── */
  useEffect(() => {
    const fetchPopularPlaces = async () => {
      setIsLoadingPopular(true);
      const token = localStorage.getItem('token');
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/places/popular`, {
          params: { page: 0, size: 6 },
          headers: getApiHeaders(i18n.language, token),
        });
        const data = extractPlacesList(res.data);
        if (data.length > 0) {
          const mapped = data.map(mapPlaceSummary);
          setPopularPlaces(mapped);
          setFavorites(mapped.filter((p) => p.isFavorite).map((p) => p.id));
        }
      } catch (err) {
        console.warn('Could not fetch popular places:', err.message);
      } finally {
        setIsLoadingPopular(false);
      }
    };
    fetchPopularPlaces();
  }, [i18n.language]);

  /* ── recommended places ── */
  useEffect(() => {
    const fetchRecommended = async () => {
      setIsLoadingRec(true);
      const token = localStorage.getItem('token');
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/places/recommendations`, {
          headers: getApiHeaders(i18n.language, token),
        });
        const mapped = extractPlacesList(res.data).map(mapPlaceSummary);
        setRecommended(mapped);
        setFavorites((prev) => [
          ...new Set([...prev, ...mapped.filter((p) => p.isFavorite).map((p) => p.id)]),
        ]);
      } catch (err) {
        console.warn('Could not fetch recommendations:', err.message);
      } finally {
        setIsLoadingRec(false);
      }
    };
    fetchRecommended();
  }, [i18n.language]);

  /* ── favorite toggle ── */
  const handleToggleFavorite = async (placeId, e) => {
    e.stopPropagation();
    e.preventDefault();
    const isFav = favorites.includes(placeId);
    setFavorites((prev) => isFav ? prev.filter((id) => id !== placeId) : [...prev, placeId]);
    setPopularPlaces((prev) =>
      prev.map((p) => (p.id === placeId ? { ...p, isFavorite: !isFav } : p))
    );
    setRecommended((prev) =>
      prev.map((p) => (p.id === placeId ? { ...p, isFavorite: !isFav } : p))
    );
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const headers = getApiHeaders(i18n.language, token);
      if (isFav) {
        await axios.delete(`${API_BASE_URL}/api/v1/users/favorite-places/${placeId}`, { headers });
      } else {
        await axios.post(`${API_BASE_URL}/api/v1/users/favorite-places/${placeId}`, null, { headers });
      }
    } catch {
      setFavorites((prev) => isFav ? [...prev, placeId] : prev.filter((id) => id !== placeId));
    }
  };

  return (
    <>
      {showSearch && (
        <SearchModal
          onClose={() => setShowSearch(false)}
          isRTL={isRTL}
          lang={i18n.language}
        />
      )}

      <div
        className={`min-h-screen flex flex-col relative ${isRTL ? 'font-arabic' : ''}`}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* ── Background: absolute so it spans full width behind navbar ── */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src={bgImage}
            alt=""
            className="w-full h-full object-cover opacity-50 scale-105"
          />
          <div className="absolute inset-0 bg-black/55" />
        </div>

        {/* ── Content: nav-reactive shifts with navbar on hover ── */}
        <div className={`relative z-10 flex-grow ${isRTL ? 'nav-reactive-right' : 'nav-reactive'}`}>
          <div className="px-12 py-10 flex flex-col gap-8">

            {/* Top bar: greeting + icons */}
            <div className="flex justify-between items-center">
              <span className="text-white/80 text-base">
                {isRTL ? `مرحباً، ${userName}` : `Hi, ${userName}`}
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/notifications')}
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
                <button
                  onClick={() => navigate('/profile')}
                  className="w-10 h-10 rounded-full border-2 border-white/30 bg-white/10 flex items-center justify-center overflow-hidden hover:border-white/60 transition"
                >
                  <AuthImage
                    src={profilePicture}
                    alt="profile"
                    className="w-full h-full object-cover"
                    placeholder={<i className="fa-solid fa-user text-white text-base" />}
                  />
                </button>
              </div>
            </div>

            {/* Title */}
            <h1 className="text-4xl md:text-5xl font-bold text-white leading-tight uppercase max-w-2xl">
              {isRTL
                ? 'مستعد لاستكشاف مصر؟\nسواح دليلك.'
                : 'Ready for Egypt?\nSawah is Your Guide.'}
            </h1>

            {/* Search bar — opens modal on click */}
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl px-5 py-3 max-w-xl w-full hover:bg-white/15 transition">
              <button
                onClick={() => setShowSearch(true)}
                className="flex items-center gap-3 flex-1 text-left"
              >
                <i className="fa-solid fa-magnifying-glass text-white/60 text-lg" />
                <span className="flex-1 text-white/50 text-sm">
                  {isRTL ? 'ابحث عن مكان...' : 'Search for a place...'}
                </span>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); navigate('/explore'); }}
                className="text-white/60 hover:text-white transition"
                aria-label="explore-by-image"
              >
                <i className="fa-regular fa-camera text-lg" />
              </button>
            </div>

            {/* Categories */}
            <div className="flex gap-4 flex-wrap">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => navigate(`/category/${cat.id}`)}
                  className="flex flex-col items-center gap-2 px-6 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 hover:border-[#965C3F]/40 hover:scale-105 transition-all duration-200 min-w-[130px]"
                >
                  <AuthImage
                    src={cat.iconUrl}
                    alt=""
                    className="w-7 h-7 object-contain"
                    placeholder={<i className={`${cat.icon || 'fa-solid fa-location-dot'} text-2xl text-[#965C3F]`} />}
                  />
                  <span className="text-xs text-white/80 text-center leading-tight whitespace-pre-line">
                    {isRTL ? cat.nameAr : cat.nameEn}
                  </span>
                </button>
              ))}
            </div>

            {/* Most Popular */}
            <div>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-lg font-semibold text-white">
                  {isRTL ? 'الأكثر شعبية' : 'Most Popular'}
                </h2>
                <button onClick={() => navigate('/popular')} className="text-[#965C3F] hover:text-[#b5714e] text-sm font-medium transition">
                  {isRTL ? 'عرض الكل' : 'See All'}
                </button>
              </div>

              {isLoadingPopular ? (
                <div className="flex gap-5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex-shrink-0 w-[260px] h-[190px] rounded-[24px] bg-white/5 animate-pulse" />
                  ))}
                </div>
              ) : popularPlaces.length === 0 ? (
                <p className="text-white/40 text-sm">
                  {isRTL ? 'لا توجد أماكن متاحة حالياً.' : 'No places available right now.'}
                </p>
              ) : (
                <div className="flex gap-5 overflow-x-auto pb-2 scrollbar-hide">
                  {popularPlaces.map((place) => {
                    const isFav = favorites.includes(place.id);
                    const displayName = isRTL ? place.nameAr : place.name;
                    const displayGov = isRTL ? place.governorateAr : place.governorate;

                    return (
                      <div
                        key={place.id}
                        onClick={() => navigate(`/place/${place.id}`)}
                        className="relative flex-shrink-0 w-[260px] h-[190px] rounded-[24px] overflow-hidden cursor-pointer group hover:scale-[1.03] transition-transform duration-300 shadow-lg"
                      >
                        <AuthImage
                          src={place.image}
                          alt={displayName}
                          fallbackSrc={DEFAULT_PLACE_IMAGE}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                        <button
                          onClick={(e) => handleToggleFavorite(place.id, e)}
                          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/35 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-black/55 transition text-base"
                        >
                          <i className={isFav ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white'} />
                        </button>

                        <div className="absolute bottom-4 left-4 right-4 z-10">
                          <div className="flex justify-between items-start gap-2 mb-1">
                            <h3 className="text-white font-semibold text-sm leading-tight line-clamp-1 flex-1">
                              {displayName}
                            </h3>
                            <div className="flex items-center gap-1 text-amber-400 text-xs font-bold flex-shrink-0 bg-black/30 px-2 py-0.5 rounded-full">
                              <i className="fa-solid fa-star text-[10px]" />
                              <span>{Number(place.rating).toFixed(1)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-white/65 text-xs">
                            <i className="fa-solid fa-location-dot text-[#965C3F]" />
                            <span className="truncate">Egypt, {displayGov}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recommended Places */}
            <div>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-lg font-semibold text-white">
                  {isRTL ? 'أماكن مقترحة' : 'Recommended Places'}
                </h2>
              </div>

              {isLoadingRec ? (
                <div className="flex flex-col gap-3 max-w-2xl">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-24 rounded-2xl bg-white/5 animate-pulse" />
                  ))}
                </div>
              ) : recommended.length === 0 ? (
                <p className="text-white/40 text-sm">
                  {isRTL ? 'لا توجد توصيات حالياً.' : 'No recommendations yet.'}
                </p>
              ) : (
                <div className="flex flex-col gap-3 max-w-2xl">
                  {recommended.map((place) => {
                    const isFav = favorites.includes(place.id);
                    const displayName = isRTL ? place.nameAr : place.name;
                    const displayGov = isRTL ? place.governorateAr : place.governorate;

                    return (
                      <div
                        key={place.id}
                        onClick={() => navigate(`/place/${place.id}`, { state: { place } })}
                        className="flex items-center gap-4 p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 hover:bg-white/15 transition cursor-pointer"
                      >
                        <div className="w-28 h-20 rounded-xl overflow-hidden flex-shrink-0">
                          <AuthImage
                            src={place.image}
                            alt={displayName}
                            fallbackSrc={DEFAULT_PLACE_IMAGE}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-white font-semibold text-sm truncate">{displayName}</h3>
                          <p className="flex items-center gap-1 text-white/65 text-xs mt-1 truncate">
                            <i className="fa-solid fa-location-dot text-[#965C3F] text-[10px]" />
                            Egypt, {displayGov}
                          </p>
                          <div className="flex items-center gap-1 text-amber-400 text-xs font-bold mt-1">
                            <i className="fa-solid fa-star text-[10px]" />
                            <span>{Number(place.rating).toFixed(1)}</span>
                            <span className="text-white/55 font-normal">({place.ratingCount})</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleToggleFavorite(place.id, e)}
                          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition flex-shrink-0"
                        >
                          <i className={isFav ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white/80'} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* ── Footer: full width (navbar overlays on top as it's fixed) ── */}
        <div className="relative z-10">
          <Footer />
        </div>
      </div>
    </>
  );
}
