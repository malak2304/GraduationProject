import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { getApiHeaders, extractPlacesList, mapPlaceSummary, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';

const CATEGORIES_META = {
  1: { en: 'Historical & Archaeological', ar: 'تاريخي وأثري' },
  2: { en: 'Religious',                   ar: 'ديني'          },
  3: { en: 'Entertainment',               ar: 'ترفيهي'        },
  4: { en: 'Nature',                      ar: 'طبيعي'         },
};

export default function Category() {
  const { categoryId } = useParams();
  const navigate       = useNavigate();
  const { i18n }       = useTranslation();
  const isRTL          = i18n.language === 'ar';

  const [places,    setPlaces]    = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const meta         = CATEGORIES_META[categoryId] || {};
  const categoryName = isRTL ? meta.ar : meta.en;

  /* ── Move the page scrollbar to the left in Arabic.
        Set direction on <html> only while this page is mounted; revert on unmount. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    const fetchPlaces = async () => {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/places/category/${categoryId}`, {
          params:  { page: 0, size: 20 },
          headers: getApiHeaders(i18n.language, token),
        });
        const data   = extractPlacesList(res.data);
        const mapped = data.map(mapPlaceSummary);
        setPlaces(mapped);
        setFavorites(mapped.filter((p) => p.isFavorite).map((p) => p.id));
      } catch (err) {
        console.warn('Category fetch error:', err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlaces();
  }, [categoryId, i18n.language]);

  const handleToggleFavorite = async (placeId, e) => {
    e.stopPropagation();
    e.preventDefault();
    const isFav = favorites.includes(placeId);
    setFavorites((prev) => isFav ? prev.filter((id) => id !== placeId) : [...prev, placeId]);
    setPlaces((prev) => prev.map((p) => p.id === placeId ? { ...p, isFavorite: !isFav } : p));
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
    <div
      className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="absolute inset-0 z-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col flex-grow px-10 py-8`}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">{categoryName}</h1>
            <p className="text-white/50 text-sm">{isRTL ? 'الأماكن في هذا القسم' : 'Places in this category'}</p>
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1,2,3,4,5,6,7,8].map((i) => (
              <div key={i} className="h-[200px] rounded-3xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : places.length === 0 ? (
          <div className="flex-grow flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <i className="fa-solid fa-map-location-dot text-white/20 text-3xl" />
            </div>
            <p className="text-white/50 text-base">
              {isRTL ? 'لا توجد أماكن في هذا القسم.' : 'No places found in this category.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {places.map((place) => {
              const isFav       = favorites.includes(place.id);
              const displayName = isRTL ? place.nameAr        : place.name;
              const displayGov  = isRTL ? place.governorateAr : place.governorate;
              return (
                <div
                  key={place.id}
                  onClick={() => navigate(`/place/${place.id}`)}
                  className="relative h-[200px] rounded-3xl overflow-hidden cursor-pointer group hover:scale-[1.02] transition-transform duration-300 shadow-lg border border-white/10"
                >
                  <AuthImage
                    src={place.image} alt={displayName}
                    fallbackSrc={DEFAULT_PLACE_IMAGE}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <button
                    onClick={(e) => handleToggleFavorite(place.id, e)}
                    className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-black/60 transition"
                  >
                    <i className={isFav ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white'} />
                  </button>
                  <div className="absolute bottom-4 left-4 right-4 z-10">
                    <div className="flex items-center gap-1 text-amber-400 text-xs font-bold mb-1">
                      <i className="fa-solid fa-star text-[10px]" />
                      <span>{Number(place.rating).toFixed(1)}</span>
                    </div>
                    <h3 className="text-white font-semibold text-sm line-clamp-1 mb-0.5">{displayName}</h3>
                    <div className="flex items-center gap-1 text-white/60 text-xs">
                      <i className="fa-solid fa-location-dot text-[#965C3F] text-[10px]" />
                      <span className="truncate">Egypt, {displayGov}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
