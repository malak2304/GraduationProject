import API_BASE_URL from '../apiConfig';

export const DEFAULT_PLACE_IMAGE =
  'https://images.unsplash.com/photo-1539650116574-8efeb43e2750?auto=format&fit=crop&w=800&q=85';

export const getApiHeaders = (lang = 'en', token = null) => {
  const headers = {
    'ngrok-skip-browser-warning': 'true',
    'Accept-Language': lang,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

export const buildImageUrl = (rawImage) => {
  if (!rawImage || typeof rawImage !== 'string') return null;
  const trimmed = rawImage.trim();
  if (!trimmed || trimmed === '/') return null;
  if (trimmed.startsWith('http')) return trimmed;
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

const isBadImageUrl = (rawImage) => {
  if (!rawImage) return true;
  const lower = rawImage.toLowerCase();
  return (
    lower.includes('placeholder') ||
    lower.includes('welcome') ||
    lower.includes('default') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1')
  );
};

/** Unwrap ApiResponse + Spring Page (data.content) or plain arrays */
export const extractPlacesList = (responseData) => {
  const payload = responseData?.data ?? responseData;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  if (Array.isArray(payload?.data?.content)) return payload.data.content;
  return [];
};

export const mapPlaceSummary = (item) => {
  const rawImage = item.mainImageUrl || item.imageUrl || item.image;
  let image = buildImageUrl(rawImage);
  if (!image || isBadImageUrl(rawImage)) {
    image = DEFAULT_PLACE_IMAGE;
  }

  return {
    id: item.id,
    name: item.nameEn || item.name || item.title,
    nameAr: item.nameAr || item.nameEn || item.name,
    image,
    rating: item.averageRating ?? item.rating ?? 0,
    ratingCount: item.totalReviews ?? item.ratingCount ?? 0,
    governorate: item.governorateEn || item.governorate || 'Egypt',
    governorateAr: item.governorateAr || item.governorateEn || 'مصر',
    isFavorite: Boolean(item.isFavorite),
    description: item.descriptionEn || item.description || '',
    descriptionAr: item.descriptionAr || item.descriptionEn || '',
    latitude: item.latitude ?? item.lat ?? null,
    longitude: item.longitude ?? item.lng ?? null,
  };
};

/** Lightweight shape for map markers (from /places/within-bounds). */
export const mapPlaceMarker = (item) => ({
  id: item.id,
  name: item.nameEn || item.name || item.title,
  nameAr: item.nameAr || item.nameEn || item.name,
  latitude: Number(item.latitude ?? item.lat),
  longitude: Number(item.longitude ?? item.lng),
});

/** Keep only markers that carry a usable coordinate pair. */
export const hasValidCoords = (m) =>
  Number.isFinite(m.latitude) && Number.isFinite(m.longitude) &&
  !(m.latitude === 0 && m.longitude === 0);

/**
 * Driving route between two [lat, lng] points via the free OSRM demo server
 * (no API key). Returns distance (km), a human duration, and the polyline as
 * [lat, lng] pairs ready for a Leaflet <Polyline>. Returns null on failure so
 * callers can fall back to a straight line.
 */
export const fetchRoute = async (from, to) => {
  if (!from || !to) return null;
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from[1]},${from[0]};${to[1]},${to[0]}` +
    `?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) return null;
    return {
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
      coordinates: (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]),
    };
  } catch {
    return null;
  }
};

/** "5 hours" / "45 min" / "5 hr 20 min" from a minute count, bilingual. */
export const formatDuration = (minutes, isRTL = false) => {
  if (!Number.isFinite(minutes)) return '';
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const hLabel = isRTL ? 'ساعة' : h === 1 ? 'hour' : 'hours';
  const mLabel = isRTL ? 'دقيقة' : 'min';
  if (h && m) return `${h} ${hLabel} ${m} ${mLabel}`;
  if (h) return `${h} ${hLabel}`;
  return `${m} ${mLabel}`;
};

/** Straight-line distance (km) — fallback when OSRM is unavailable. */
export const haversineKm = (from, to) => {
  if (!from || !to) return null;
  const R = 6371;
  const dLat = ((to[0] - from[0]) * Math.PI) / 180;
  const dLng = ((to[1] - from[1]) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from[0] * Math.PI) / 180) *
    Math.cos((to[0] * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const mapPlaceDetails = (item, isRTL = false) => {
  const photos = item.photos || [];
  const firstPhoto = photos.find((p) => p?.url);
  const rawImage = firstPhoto?.url || item.mainImageUrl || item.imageUrl;
  let image = buildImageUrl(rawImage);
  if (!image || isBadImageUrl(rawImage)) {
    image = DEFAULT_PLACE_IMAGE;
  }

  const normalizeCoord = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num === 0) return undefined;
    return num;
  };

  const latitude = normalizeCoord(item.latitude ?? item.lat ?? null);
  const longitude = normalizeCoord(item.longitude ?? item.lng ?? null);

  return {
    id: item.id,
    name: item.nameEn || item.name,
    nameAr: item.nameAr || item.nameEn,
    image,
    rating: item.averageRating ?? 0,
    ratingCount: item.totalReviews ?? 0,
    governorate: item.governorateEn || 'Egypt',
    governorateAr: item.governorateAr || 'مصر',
    isFavorite: Boolean(item.isFavorite),
    description: isRTL
      ? item.descriptionAr || item.descriptionEn || ''
      : item.descriptionEn || item.descriptionAr || '',
    descriptionAr: item.descriptionAr || item.descriptionEn || '',
    photos: photos.map((p) => buildImageUrl(p.url)).filter(Boolean),
    openTime: item.openTime,
    closeTime: item.closeTime,
    latitude,
    longitude,
    bookingUrl: item.bookingUrl,
  };
};

export const mapVisitedToHistory = (item) => ({
  id: item.id,
  query: item.nameEn || item.name,
  queryAr: item.nameAr || item.nameEn,
  image: buildImageUrl(item.mainImageUrl) || DEFAULT_PLACE_IMAGE,
});

export const collectFavoriteIds = (places) =>
  places.filter((p) => p.isFavorite).map((p) => p.id);
