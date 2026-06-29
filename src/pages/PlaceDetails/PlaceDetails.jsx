import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { getApiHeaders, mapPlaceDetails, DEFAULT_PLACE_IMAGE, buildImageUrl } from '../../utils/placeApi';
import ProvidersModal from '../../components/ProvidersModal/ProvidersModal';
import AuthImage from '../../components/AuthImage/AuthImage';

// Accepts the time in any shape the API might return:
//   string "HH:mm:ss" / "HH:mm", array [h, m], or object { hour, minute }.
const formatTime = (t) => {
  if (!t) return null;
  let h, m;
  if (typeof t === 'string') {
    [h, m] = t.split(':').map(Number);
  } else if (Array.isArray(t)) {
    [h, m] = t;
  } else {
    h = t.hour;
    m = t.minute;
  }
  h = h ?? 0;
  const mm = String(m ?? 0).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${ampm}`;
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)} mins ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  return `${Math.floor(diff / 86400)} days ago`;
};

const StarRating = ({ value, max = 5, onSelect, size = 'text-base' }) => (
  <div className="flex gap-0.5">
    {Array.from({ length: max }).map((_, i) => (
      <button key={i} type="button" onClick={() => onSelect?.(i + 1)}
        className={`${size} transition ${i < value ? 'text-amber-400' : 'text-white/30'} ${onSelect ? 'hover:text-amber-300 cursor-pointer' : 'cursor-default'}`}>
        <i className="fa-solid fa-star" />
      </button>
    ))}
  </div>
);

const INNER = 'bg-linear-to-b from-[#7a4a36]/55 to-[#3c5573]/55 border border-white/15 rounded-2xl';
const BTN_GRADIENT = 'bg-linear-to-r from-[#965C3F] to-[#4B698B] hover:from-[#7a4a32] hover:to-[#3a5470] text-white font-semibold transition shadow-md border border-white/15';

export default function PlaceDetails() {
  const { placeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  // Optional seed passed from the caller (e.g. the map card) so the correct
  // image/name show instantly while the full details load.
  const seed = location.state?.place || null;

  const [place, setPlace] = useState(seed);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPhoto, setCurrentPhoto] = useState(0);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [isFavorite, setIsFavorite] = useState(Boolean(seed?.isFavorite));
  const [isVisited, setIsVisited] = useState(false);
  const [visitedFlash, setVisitedFlash] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [distribution, setDistribution] = useState({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const [activeService, setActiveService] = useState(null);

  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editStars, setEditStars] = useState(0);
  const [editText, setEditText] = useState('');

  const fetchPlace = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/places/${placeId}`, { headers: getApiHeaders(i18n.language, token) });
      const raw = res.data?.data || res.data;
      const mapped = mapPlaceDetails(raw, isRTL);

      mapped.prices = raw.prices || null;
      mapped.bookingUrl = raw.bookingUrl || mapped.bookingUrl;

      setPlace(mapped);
      setIsFavorite(Boolean(raw.isFavorite));
      setIsVisited(Boolean(raw.isVisited));

      // Embedded reviews from place details
      const embedded = Array.isArray(raw.reviews) ? raw.reviews : [];
      setReviews(embedded);

      // Distribution: prefer numOfStars from API, fall back to embedded reviews
      const ns = raw.numOfStars || {};
      const newDist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      let hasDist = false;
      Object.entries(ns).forEach(([key, val]) => {
        const num = parseInt(String(key).replace(/\D/g, ''), 10);
        if (num >= 1 && num <= 5 && typeof val === 'number') {
          newDist[num] = val;
          if (val > 0) hasDist = true;
        }
      });
      // Fallback: calculate from the embedded reviews list
      if (!hasDist && embedded.length > 0) {
        embedded.forEach((r) => {
          const s = Math.round(r.stars ?? r.rating ?? 0);
          if (s >= 1 && s <= 5) newDist[s] = (newDist[s] || 0) + 1;
        });
      }
      setDistribution(newDist);
    } catch (err) { console.warn('Place details error:', err.message); }
    finally { if (!silent) setIsLoading(false); }
  }, [placeId, i18n.language, isRTL]);

  useEffect(() => { fetchPlace(); }, [fetchPlace]);

  // Close menu on any outside click
  useEffect(() => {
    if (openMenuId === null) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId]);

  // Preload next/prev photos for snappy nav
  useEffect(() => {
    if (!place?.photos?.length) return;
    place.photos.forEach((url) => { const img = new Image(); img.src = url; });
  }, [place]);

  const handleToggleVisited = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const wasVisited = isVisited;
    const next = !wasVisited;
    setIsVisited(next);
    setVisitedFlash(true);
    setTimeout(() => setVisitedFlash(false), 2200);
    try {
      const headers = getApiHeaders(i18n.language, token);
      // Same URL acts as toggle: POST adds when not visited; DELETE removes when visited.
      if (next) {
        await axios.post(`${API_BASE_URL}/api/v1/users/visited-places/${placeId}`, null, { headers });
      } else {
        await axios.delete(`${API_BASE_URL}/api/v1/users/visited-places/${placeId}`, { headers });
      }
      // Refetch silently so isVisited reflects the actual backend state
      fetchPlace(true);
    } catch (err) {
      setIsVisited(wasVisited);
      console.warn('Toggle visited error:', err.response?.data || err.message);
    }
  };

  const handleToggleFavorite = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const next = !isFavorite;
    setIsFavorite(next);
    try {
      const headers = getApiHeaders(i18n.language, token);
      if (next) await axios.post(`${API_BASE_URL}/api/v1/users/favorite-places/${placeId}`, null, { headers });
      else await axios.delete(`${API_BASE_URL}/api/v1/users/favorite-places/${placeId}`, { headers });
    } catch { setIsFavorite(!next); }
  };

  const handleStartEdit = (r) => {
    setEditingId(r.id);
    setEditStars(r.stars ?? r.rating ?? 0);
    setEditText(r.comment ?? r.content ?? '');
    setOpenMenuId(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditStars(0);
    setEditText('');
  };

  const handleSaveEdit = async (r) => {
    if (!editStars || !editText.trim()) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    const prevReviews = reviews;
    setReviews((prev) => prev.map((x) => x.id === r.id ? { ...x, stars: editStars, comment: editText, updatedAt: new Date().toISOString() } : x));
    setEditingId(null);
    try {
      await axios.put(
        `${API_BASE_URL}/api/v1/reviews/${r.id}`,
        { stars: editStars, content: editText },
        { headers: { ...getApiHeaders(i18n.language, token), 'Content-Type': 'application/json' } }
      );
      fetchPlace(true);
    } catch (err) {
      setReviews(prevReviews);
      console.warn('Edit review error:', err.response?.data || err.message);
    }
  };

  const handleDeleteReview = async (r) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setOpenMenuId(null);
    const prevReviews = reviews;
    const prevDist = distribution;
    setReviews((prev) => prev.filter((x) => x.id !== r.id));
    setDistribution((d) => ({ ...d, [r.stars]: Math.max(0, (d[r.stars] || 0) - 1) }));
    try {
      await axios.delete(
        `${API_BASE_URL}/api/v1/reviews/${r.id}`,
        { headers: getApiHeaders(i18n.language, token) }
      );
      fetchPlace(true);
    } catch (err) {
      setReviews(prevReviews);
      setDistribution(prevDist);
      console.warn('Delete review error:', err.response?.data || err.message);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewRating || !reviewText.trim()) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    setSubmitting(true);
    setReviewError('');

    const savedText = reviewText;
    const savedRating = reviewRating;
    const optimistic = {
      id: `opt-${Date.now()}`,
      stars: savedRating,
      comment: savedText,
      createdAt: new Date().toISOString(),
      touristName: localStorage.getItem('firstName') || 'You',
      touristImage: localStorage.getItem('profilePicture') || null,
      isOwnReview: true,
    };
    setReviews((prev) => [optimistic, ...prev]);
    setDistribution((d) => ({ ...d, [savedRating]: (d[savedRating] || 0) + 1 }));
    setReviewText('');
    setReviewRating(0);

    try {
      await axios.post(
        `${API_BASE_URL}/api/v1/reviews/places/${placeId}`,
        { stars: savedRating, content: savedText },
        { headers: { ...getApiHeaders(i18n.language, token), 'Content-Type': 'application/json' } }
      );
      // Refetch place to replace optimistic review with the real one (with real id + timestamp)
      fetchPlace(true);
    } catch (err) {
      setReviews((prev) => prev.filter((r) => r.id !== optimistic.id));
      setReviewError(err.response?.data?.message || (isRTL ? 'حدث خطأ.' : 'Failed to submit.'));
    } finally { setSubmitting(false); }
  };

  const photos = place?.photos?.length ? place.photos : [place?.image].filter(Boolean);
  const desc = isRTL ? (place?.descriptionAr || place?.description) : place?.description;
  const SHORT = 80;

  // Fast nav handlers (mousedown = fires on press, no waiting for click)
  const goPrev = (e) => { e?.stopPropagation(); setCurrentPhoto((p) => (p - 1 + photos.length) % photos.length); };
  const goNext = (e) => { e?.stopPropagation(); setCurrentPhoto((p) => (p + 1) % photos.length); };

  const totalDist = Object.values(distribution).reduce((a, b) => a + b, 0);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-50 scale-105 blur-sm" />
        <div className="absolute inset-0 bg-black/60" />
      </div>
      <div className="absolute inset-0 cursor-pointer" onClick={() => navigate(-1)} />

      {/* Close button outside card */}
      <button onClick={() => navigate(-1)}
        className="absolute top-6 left-6 z-20 w-11 h-11 rounded-full bg-black/40 backdrop-blur-sm border-2 border-white/40 flex items-center justify-center text-white hover:bg-black/60 transition">
        <i className="fa-solid fa-xmark text-lg" />
      </button>

      {/* Card */}
      <div
        className="relative z-10 w-full max-w-2xl mx-4 max-h-[92vh] overflow-y-auto rounded-[28px] bg-linear-to-b from-[#A56F4D] via-[#6F7894] to-[#5D7BA0] border border-white/20 shadow-2xl scrollbar-thumb-only"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image */}
        <div className="p-3">
          <div className="relative h-80 rounded-2xl overflow-hidden">
            {isLoading && photos.length === 0 ? (
              <div className="w-full h-full bg-linear-to-b from-[#3a4456] to-[#2a3344] flex items-center justify-center">
                <i className="fa-solid fa-spinner animate-spin text-white/50 text-3xl" />
              </div>
            ) : (
              <AuthImage
                src={photos[currentPhoto]}
                fallbackSrc={DEFAULT_PLACE_IMAGE}
                alt={place?.name}
                className="w-full h-full object-cover"
              />
            )}
            <button onClick={handleToggleFavorite}
              className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center hover:bg-black/50 transition">
              <i className={isFavorite ? 'fa-solid fa-heart text-red-500 text-lg' : 'fa-regular fa-heart text-white text-lg'} />
            </button>
            {photos.length > 1 && (
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                {photos.map((_, i) => (
                  <button key={i} onMouseDown={(e) => { e.stopPropagation(); setCurrentPhoto(i); }}
                    className={`h-2 rounded-full transition-all ${i === currentPhoto ? 'bg-white w-6' : 'bg-white/50 w-2'}`} />
                ))}
              </div>
            )}
            {photos.length > 1 && (
              <>
                <button onMouseDown={goPrev}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 active:bg-black/80 transition z-10">
                  <i className="fa-solid fa-chevron-left" />
                </button>
                <button onMouseDown={goNext}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 active:bg-black/80 transition z-10">
                  <i className="fa-solid fa-chevron-right" />
                </button>
              </>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <i className="fa-solid fa-spinner animate-spin text-white text-3xl" />
          </div>
        ) : !place ? (
          <div className="text-center py-12 text-white/60">{isRTL ? 'تعذر تحميل المكان.' : 'Could not load place.'}</div>
        ) : (
          <>
            {/* Top info section */}
            <div className="px-6 pb-4">

              {/* Name + Rating */}
              <div className="flex justify-between items-start gap-3 mb-1">
                <div className="flex-1">
                  <h1 className="text-[#1a2645] font-bold text-xl leading-tight">{isRTL ? place.nameAr : place.name}</h1>
                  <div className="flex items-center gap-1 mt-1 text-white/85 text-xs">
                    <i className="fa-solid fa-location-dot text-white/85 text-[10px]" />
                    <span>Egypt, {isRTL ? place.governorateAr : place.governorate}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <i className="fa-solid fa-star text-amber-400 text-sm" />
                  <span className="text-white font-bold text-base">{Number(place.rating).toFixed(1)}</span>
                  <span className="text-white/70 text-xs">({place.ratingCount})</span>
                </div>
              </div>

              {/* I Visited button */}
              <div className="mt-2 flex items-center gap-2">
                <button
                  onClick={handleToggleVisited}
                  className={`group inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition border ${isVisited
                      ? 'bg-green-500/20 border-green-400/50 text-green-200 hover:bg-red-500/20 hover:border-red-400/50 hover:text-red-200'
                      : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                    }`}
                  title={isVisited ? (isRTL ? 'إزالة من السجل' : 'Remove from history') : undefined}
                >
                  {isVisited ? (
                    <>
                      <i className="fa-solid fa-circle-check group-hover:hidden" />
                      <i className="fa-solid fa-circle-xmark hidden group-hover:inline" />
                      <span className="group-hover:hidden">{isRTL ? 'تمت الزيارة' : 'Visited'}</span>
                      <span className="hidden group-hover:inline">{isRTL ? 'إزالة من السجل' : 'Remove from History'}</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-location-arrow" />
                      <span>{isRTL ? 'زرت هذا المكان' : 'I Visited This Place'}</span>
                    </>
                  )}
                </button>
                {visitedFlash && (
                  <span className={`text-xs ${isVisited ? 'text-green-300' : 'text-white/60'}`}>
                    {isVisited
                      ? (isRTL ? 'تمت الإضافة للسجل!' : 'Added to history!')
                      : (isRTL ? 'تمت الإزالة من السجل.' : 'Removed from history.')}
                  </span>
                )}
              </div>

              {/* OverView */}
              <div className="mt-3">
                <h2 className="text-[#1a2645] font-bold text-base mb-1">{isRTL ? 'نظرة عامة' : 'OverView'}</h2>
                {desc ? (
                  <p className="text-white/90 text-sm leading-relaxed">
                    {showFullDesc || desc.length <= SHORT ? desc : (
                      <>
                        {desc.slice(0, SHORT)}...
                        <button onClick={() => setShowFullDesc(true)}
                          className="text-blue-200 hover:text-blue-100 ml-1 font-semibold">
                          {isRTL ? 'اقرأ المزيد' : 'Read More'}
                        </button>
                      </>
                    )}
                    {showFullDesc && desc.length > SHORT && (
                      <button onClick={() => setShowFullDesc(false)}
                        className="text-blue-200 hover:text-blue-100 ml-1 font-semibold">
                        {isRTL ? 'أقل' : 'Less'}
                      </button>
                    )}
                  </p>
                ) : (
                  <p className="text-white/60 text-sm">{isRTL ? 'لا يوجد وصف.' : 'No description.'}</p>
                )}
              </div>

              {/* Opening Hours */}
              {(place.openTime || place.closeTime) && (
                <div className="mt-3">
                  <h2 className="text-[#1a2645] font-bold text-base mb-1">{isRTL ? 'ساعات العمل' : 'Opening Hours'}</h2>
                  <div className="flex items-center justify-between">
                    <div className="text-white/90 text-sm">
                      <div>{isRTL ? 'يومياً' : 'Everyday'}</div>
                      <div>({formatTime(place.openTime)}{place.openTime && place.closeTime ? '-' : ''}{formatTime(place.closeTime)})</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const url = new URL(window.location.origin);
                          url.pathname = '/map';
                          url.searchParams.set('place', placeId);
                          if (place?.latitude != null && place?.longitude != null) {
                            url.searchParams.set('lat', String(place.latitude));
                            url.searchParams.set('lng', String(place.longitude));
                          }
                          navigate(`${url.pathname}${url.search}`);
                        }}
                        className="w-10 h-8 rounded-md bg-white/25 backdrop-blur-sm flex items-center justify-center hover:bg-white/40 transition"
                        aria-label="show-on-map"
                      >
                        <i className="fa-solid fa-location-dot text-red-400" />
                      </button>
                      <button
                        onClick={() => navigate('/explore')}
                        className="w-10 h-8 rounded-md bg-white/25 backdrop-blur-sm flex items-center justify-center hover:bg-white/40 transition"
                        aria-label="explore-by-image"
                      >
                        <i className="fa-solid fa-camera text-white/90" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Prices */}
              {Array.isArray(place.prices) && place.prices.length > 0 && (
                <div className="mt-3">
                  <h2 className="text-[#1a2645] font-bold text-base mb-1">{isRTL ? 'الأسعار' : 'Prices'}</h2>
                  <div className="flex flex-col gap-0.5 text-sm">
                    {place.prices.map((p, i) => {
                      const nationality = isRTL ? p.visitorNationalityAr : p.visitorNationalityEn;
                      const category = isRTL ? p.visitorCategoryAr : p.visitorCategoryEn;
                      const label = [nationality, category].filter(Boolean).join(' ');
                      return (
                        <div key={p.id ?? i} className="text-white/90">
                          {label}: <span className="text-blue-200 font-semibold">{p.price} EGP</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Divider */}
            <div className="mx-6 h-px bg-white/25" />

            {/* Reviews */}
            <div className="px-6 py-4">
              <h2 className="text-[#1a2645] font-bold text-lg mb-3">{isRTL ? 'التقييمات' : 'Reviews'}</h2>

              {/* Rating summary */}
              <div className={`flex items-center gap-5 ${INNER} p-4 mb-3`}>
                <div className="text-center shrink-0">
                  <div className="text-4xl font-bold text-white leading-none">{Number(place.rating).toFixed(1)}</div>
                  <div className="mt-1.5"><StarRating value={Math.round(place.rating)} size="text-sm" /></div>
                  <div className="text-white/70 text-xs mt-1">{place.ratingCount} Reviews</div>
                </div>
                <div className="flex-1 flex flex-col gap-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = distribution[star] || 0;
                    const pct = totalDist ? (count / totalDist) * 100 : 0;
                    return (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="text-white/90 w-2 font-medium">{star}</span>
                        <i className="fa-solid fa-star text-amber-400 text-xs" />
                        <div className="flex-1 h-2.5 rounded-full overflow-hidden">
                          <div className="h-full bg-[#1a2645] rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Review cards */}
              {reviews.length > 0 && (
                <div className="flex flex-col gap-2 mb-3">
                  {reviews.slice(0, 10).map((r, i) => (
                    <div key={r.id ?? i} className={`${INNER} p-3 flex gap-3 relative`}>
                      <div className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
                        <AuthImage
                          src={buildImageUrl(r.touristImage || r.userProfilePicture)}
                          alt=""
                          className="w-full h-full object-cover"
                          placeholder={<i className="fa-solid fa-user text-white/60 text-sm" />}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-white text-sm font-bold truncate">
                            {r.touristName || r.userName || r.userFirstName || (isRTL ? 'مستخدم' : 'User')}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {r.createdAt && <span className="text-white/60 text-xs">{timeAgo(r.createdAt)}</span>}
                            {r.isOwnReview && editingId !== r.id && !String(r.id ?? '').startsWith('opt-') && (
                              <div className="relative">
                                <button
                                  onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === r.id ? null : r.id); }}
                                  className="w-6 h-6 rounded-full hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition"
                                >
                                  <i className="fa-solid fa-ellipsis-vertical text-xs" />
                                </button>
                                {openMenuId === r.id && (
                                  <div className="absolute right-0 top-7 z-20 bg-[#2d3a52] border border-white/15 rounded-xl shadow-xl py-1 min-w-[110px] overflow-hidden">
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleStartEdit(r); }}
                                      className="w-full text-left px-3 py-2 text-white/85 text-xs hover:bg-white/10 flex items-center gap-2"
                                    >
                                      <i className="fa-solid fa-pen text-[10px]" />
                                      {isRTL ? 'تعديل' : 'Edit'}
                                    </button>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleDeleteReview(r); }}
                                      className="w-full text-left px-3 py-2 text-red-300 text-xs hover:bg-white/10 flex items-center gap-2"
                                    >
                                      <i className="fa-solid fa-trash text-[10px]" />
                                      {isRTL ? 'حذف' : 'Delete'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        {editingId === r.id ? (
                          <div className="mt-2 flex flex-col gap-2">
                            <StarRating value={editStars} onSelect={setEditStars} size="text-base" />
                            <input
                              type="text"
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-full bg-transparent border border-white/40 rounded-full px-3 py-1.5 text-white text-xs placeholder-white/40 outline-none focus:border-white/70"
                            />
                            <div className="flex gap-2">
                              <button onClick={() => handleSaveEdit(r)} disabled={!editStars || !editText.trim()}
                                className={`px-4 ${BTN_GRADIENT} disabled:opacity-40 rounded-full py-1 text-xs`}>
                                {isRTL ? 'حفظ' : 'Save'}
                              </button>
                              <button onClick={handleCancelEdit}
                                className="px-4 bg-white/10 hover:bg-white/20 border border-white/15 rounded-full py-1 text-xs text-white/80">
                                {isRTL ? 'إلغاء' : 'Cancel'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <StarRating value={Math.round(r.stars ?? r.rating ?? 0)} size="text-xs" />
                            <p className="text-white/85 text-xs leading-relaxed mt-1">{r.comment || r.content || r.text || ''}</p>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Write a Review */}
              <div className={`${INNER} p-4`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-white font-bold text-sm">{isRTL ? 'اكتب تقييماً' : 'Write a Review'}</span>
                  <StarRating value={reviewRating} onSelect={setReviewRating} size="text-lg" />
                </div>
                {reviewError && <p className="text-red-300 text-xs mb-2">{reviewError}</p>}
                <form onSubmit={handleSubmitReview} className="flex flex-col gap-3">
                  <input
                    type="text"
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder={isRTL ? 'اكتب تقييمك' : 'Write Review'}
                    className="w-full bg-transparent border border-white/40 rounded-full px-4 py-2 text-white text-sm placeholder-white/40 outline-none focus:border-white/70 transition"
                  />
                  <button type="submit" disabled={submitting || !reviewRating || !reviewText.trim()}
                    className={`mx-auto px-12 ${BTN_GRADIENT} disabled:opacity-40 rounded-full py-2 text-sm`}>
                    {submitting ? '...' : (isRTL ? 'إرسال' : 'Submit')}
                  </button>
                </form>
              </div>
            </div>

            {/* Divider */}
            <div className="mx-6 h-px bg-white/25" />

            {/* Book */}
            <div className="px-6 py-4">
              <h2 className="text-[#1a2645] font-bold text-lg mb-3">{isRTL ? 'احجز' : 'Book'}</h2>
              <div className={`${INNER} p-4`}>
                <h3 className="text-white font-bold text-sm mb-1">
                  {isRTL ? `استكشف ${place.nameAr || ''}` : `Explore the ${place.name || ''}`}
                </h3>
                <p className="text-white/80 text-xs leading-relaxed mb-4">
                  {isRTL
                    ? 'اكتشف التاريخ. خطط لزيارتك واحجز تذاكر الدخول أو الجولات الإرشادية عبر Booking.com لتجربة سلسة.'
                    : 'Sub-heading: Discover the history. Plan your visit and book your entry tickets or guided tours via Booking.com for a seamless experience.'}
                </p>
                <a
                  href={place.bookingUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center justify-center gap-2 mx-auto w-fit px-8 ${BTN_GRADIENT} rounded-full py-2 text-sm`}
                >
                  {isRTL ? 'احجز زيارتك' : 'Book Your Visit'}
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs" />
                </a>
              </div>
            </div>

            {/* Divider */}
            <div className="mx-6 h-px bg-white/25" />

            {/* Additional Services */}
            <div className="px-6 py-4 pb-6">
              <h2 className="text-[#1a2645] font-bold text-lg mb-3">{isRTL ? 'خدمات إضافية' : 'Additional Services'}</h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { serviceCode: 'GUIDE', icon: 'fa-solid fa-person', title: 'Tour Guide', titleAr: 'مرشد سياحي', desc: 'Get a Specialized guided tour', descAr: 'احصل على جولة مع مرشد متخصص' },
                  { serviceCode: 'DRIVER', icon: 'fa-solid fa-car', title: 'Car Rental', titleAr: 'تأجير سيارة', desc: 'Rent a car with driver', descAr: 'استأجر سيارة مع سائق' },
                  { serviceCode: 'TRANSLATOR', icon: 'fa-solid fa-language', title: 'Translator', titleAr: 'مترجم', desc: 'Live translation during your visit', descAr: 'ترجمة فورية خلال زيارتك' },
                ].map((svc) => (
                  <div key={svc.title} className={`${INNER} p-4 flex flex-col gap-2`}>
                    <div className="flex items-center gap-2">
                      <i className={`${svc.icon} text-white text-xl`} />
                      <span className="text-white font-bold text-sm">{isRTL ? svc.titleAr : svc.title}</span>
                    </div>
                    <p className="text-white/80 text-xs leading-tight">{isRTL ? svc.descAr : svc.desc}</p>
                    <button
                      onClick={() => setActiveService(svc)}
                      className={`mt-1 ${BTN_GRADIENT} rounded-full py-1.5 text-xs`}
                    >
                      {isRTL ? 'تصفح مزودي الخدمة' : 'Browse Providers'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {activeService && (
        <ProvidersModal
          serviceCode={activeService.serviceCode}
          serviceTitle={activeService.title}
          serviceTitleAr={activeService.titleAr}
          placeId={placeId}
          isRTL={isRTL}
          lang={i18n.language}
          onClose={() => setActiveService(null)}
        />
      )}
    </div>
  );
}
