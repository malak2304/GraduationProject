import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';
import API_BASE_URL from '../../apiConfig';
import {
  getApiHeaders,
  buildImageUrl,
  DEFAULT_PLACE_IMAGE,
  extractPlacesList,
  mapPlaceMarker,
  mapPlaceSummary,
  mapPlaceDetails,
  hasValidCoords,
  fetchRoute,
  formatDuration,
  haversineKm,
} from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';

const baseLang = (code) => (code || 'en').toLowerCase().split('-')[0];

// Alexandria — matches the design mock; used until we get the user's location.
const DEFAULT_CENTER = [31.2001, 29.9187];
const DEFAULT_ZOOM = 13;

/* ── Custom marker icons (no external image files needed) ── */
const pinSvg = (fill) =>
  `<svg width="32" height="42" viewBox="0 0 24 24" fill="${fill}" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 4px rgba(0,0,0,.55))"><path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 7 11.5 7.3 11.8.4.3.9.3 1.3 0C13 21.5 20 15.4 20 10c0-4.4-3.6-8-8-8z"/><circle cx="12" cy="10" r="3" fill="rgba(0,0,0,.35)"/></svg>`;

const placeIcon = (label, active = false) =>
  L.divIcon({
    className: '',
    html:
      `<div style="display:flex;flex-direction:column;align-items:center;${active ? 'transform:scale(1.18);' : ''}">` +
      pinSvg(active ? '#7CC2FF' : '#E6B27E') +
      `<span style="margin-top:1px;font-size:12px;font-weight:600;color:${active ? '#bfe0ff' : '#f3dcbd'};text-shadow:0 1px 4px rgba(0,0,0,.95);white-space:nowrap">${label}</span>` +
      `</div>`,
    iconSize: [140, 60],
    iconAnchor: [70, 42],
  });

const userIcon = () =>
  L.divIcon({
    className: '',
    html:
      `<div style="position:relative;width:18px;height:18px">` +
      `<span style="position:absolute;inset:-9px;border-radius:50%;background:rgba(59,130,246,.25);animation:sawahPulse 2s ease-out infinite"></span>` +
      `<span style="position:absolute;inset:0;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.5)"></span>` +
      `</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

const distanceIcon = (text) =>
  L.divIcon({
    className: '',
    html:
      `<div style="padding:4px 14px;border-radius:9999px;background:rgba(15,23,42,.85);border:1.5px solid #7CC2FF;color:#fff;font-size:13px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.45)">${text}</div>`,
    iconSize: [80, 28],
    iconAnchor: [40, 14],
  });

/* ── Bridges react-leaflet's map instance + events up to the page ── */
function MapBridge({ onReady, onMoveEnd }) {
  const map = useMap();
  useEffect(() => { onReady(map); }, [map, onReady]);
  useMapEvents({ moveend: () => onMoveEnd(map) });
  return null;
}

const StarLine = ({ rating, count }) => (
  <span className="inline-flex items-center gap-1 text-xs">
    <i className="fa-solid fa-star text-amber-400" />
    <span className="text-white font-semibold">{Number(rating || 0).toFixed(1)}</span>
    {count != null && <span className="text-white/55">({count})</span>}
  </span>
);

export default function Map() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const [currentLang, setCurrentLang] = useState(() => baseLang(i18n.language));
  const isRTL = currentLang === 'ar';

  useEffect(() => {
    const onLang = (lng) => setCurrentLang(baseLang(lng));
    i18n.on('languageChanged', onLang);
    return () => i18n.off('languageChanged', onLang);
  }, [i18n]);

  const [searchParams] = useSearchParams();
  const initialPlaceId = searchParams.get('place');
  const initialPlaceLat = Number(searchParams.get('lat'));
  const initialPlaceLng = Number(searchParams.get('lng'));

  const mapRef = useRef(null);
  const boundsTimer = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const openedInitial = useRef(false);

  const [userLocation, setUserLocation] = useState(null);
  const [markers, setMarkers] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [recLoading, setRecLoading] = useState(false);

  const [selected, setSelected] = useState(null);   // full place details
  const [route, setRoute] = useState(null);          // { distanceKm, durationMin, coordinates }
  const [routeLoading, setRouteLoading] = useState(false);

  // Search
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [listening, setListening] = useState(false);

  const token = () => localStorage.getItem('token');
  const headers = () => getApiHeaders(currentLang, token());

  /* ── Geolocation on mount ── */
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = [pos.coords.latitude, pos.coords.longitude];
        setUserLocation(loc);
        // Don't recenter on the user if we were asked to open a specific place
        // (e.g. opened from Place Details via ?place=<id>).
        if (!initialPlaceId && !openedInitial.current) {
          mapRef.current?.flyTo(loc, DEFAULT_ZOOM);
        }
      },
      () => { },
      { enableHighAccuracy: true, timeout: 8000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Fetch markers within the visible map bounds ── */
  const fetchWithinBounds = useCallback(async (map) => {
    if (!map) return;
    const b = map.getBounds();
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/v1/places/within-bounds`,
        {
          minLat: b.getSouth(),
          maxLat: b.getNorth(),
          minLng: b.getWest(),
          maxLng: b.getEast(),
        },
        { headers: { ...headers(), 'Content-Type': 'application/json' } }
      );
      const list = extractPlacesList(res.data).map(mapPlaceMarker).filter(hasValidCoords);
      setMarkers(list);
    } catch {
      /* keep previous markers on transient errors */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLang]);

  const handleMoveEnd = useCallback((map) => {
    clearTimeout(boundsTimer.current);
    boundsTimer.current = setTimeout(() => fetchWithinBounds(map), 350);
  }, [fetchWithinBounds]);

  const handleMapReady = useCallback((map) => {
    mapRef.current = map;
    setMapReady(true);
    fetchWithinBounds(map);
  }, [fetchWithinBounds]);

  /* ── Nearby places (needs the user's location) ── */
  useEffect(() => {
    if (!userLocation) return;
    const [latitude, longitude] = userLocation;
    const run = async () => {
      setRecLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/places/nearby`, {
          params: { latitude, longitude },
          headers: headers(),
        });
        setRecommended(extractPlacesList(res.data).map(mapPlaceSummary));
      } catch {
        setRecommended([]);
      } finally {
        setRecLoading(false);
      }
    };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLang, userLocation]);

  /* ── Build a route from the user to a destination ── */
  const buildRoute = useCallback(async (destLat, destLng) => {
    const origin = userLocation || DEFAULT_CENTER;
    const dest = [destLat, destLng];
    setRouteLoading(true);
    const r = await fetchRoute(origin, dest);
    if (r && r.coordinates.length) {
      setRoute(r);
    } else {
      // Straight-line fallback so the user still sees distance + a line
      setRoute({
        distanceKm: haversineKm(origin, dest),
        durationMin: NaN,
        coordinates: [origin, dest],
      });
    }
    setRouteLoading(false);
  }, [userLocation]);

  /* ── Select a place (marker click / search / nearby card) ── */
  const selectPlace = useCallback(async (id, coords) => {
    setShowSuggest(false);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/places/${id}`, { headers: headers() });
      const raw = res.data?.data || res.data;
      const place = mapPlaceDetails(raw, isRTL);
      place.prices = raw.prices || null;
      setSelected(place);
      const lat = Number(place.latitude ?? coords?.[0]);
      const lng = Number(place.longitude ?? coords?.[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        mapRef.current?.flyTo([lat, lng], 12, { duration: 0.8 });
        buildRoute(lat, lng);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRTL, currentLang, buildRoute]);

  useEffect(() => {
    if (!userLocation || !selected || !route?.coordinates?.length) return;
    const originIsDefault =
      route.coordinates[0]?.[0] === DEFAULT_CENTER[0] &&
      route.coordinates[0]?.[1] === DEFAULT_CENTER[1];
    const destLat = Number(selected.latitude);
    const destLng = Number(selected.longitude);
    if (originIsDefault && Number.isFinite(destLat) && Number.isFinite(destLng)) {
      buildRoute(destLat, destLng);
    }
  }, [userLocation, selected, route, buildRoute]);

  const routeRebuiltWithLocation = useRef(false);

  useEffect(() => {
    if (!selected || !userLocation) return;
    if (routeRebuiltWithLocation.current) return;
    const destLat = Number(selected.latitude);
    const destLng = Number(selected.longitude);
    if (!Number.isFinite(destLat) || !Number.isFinite(destLng)) return;
    routeRebuiltWithLocation.current = true;
    buildRoute(destLat, destLng);
  }, [selected, userLocation, buildRoute]);

  /* ── Auto-open a place passed via ?place=<id> (e.g. from Place Details) ── */
  useEffect(() => {
    if (mapReady && initialPlaceId && !openedInitial.current) {
      openedInitial.current = true;
      routeRebuiltWithLocation.current = false;
      const coords = Number.isFinite(initialPlaceLat) && Number.isFinite(initialPlaceLng)
        ? [initialPlaceLat, initialPlaceLng]
        : undefined;
      selectPlace(initialPlaceId, coords);
    }
  }, [mapReady, initialPlaceId, initialPlaceLat, initialPlaceLng, selectPlace]);

  /* ── Typeahead search ── */
  const runTypeahead = useCallback(async (q) => {
    if (!q.trim()) { setSuggestions([]); return; }
    setSearching(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/places/typeahead`, {
        params: { q },
        headers: headers(),
      });
      const raw = res.data?.data?.content || res.data?.data || res.data?.content || [];
      setSuggestions(Array.isArray(raw) ? raw : []);
    } catch {
      setSuggestions([]);
    } finally {
      setSearching(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLang]);

  useEffect(() => {
    const t = setTimeout(() => runTypeahead(query), 300);
    return () => clearTimeout(t);
  }, [query, runTypeahead]);

  const handlePickSuggestion = (item) => {
    // Record the search (fire-and-forget) then focus the place on the map.
    if (token() && item.id) {
      axios.post(`${API_BASE_URL}/api/v1/users/recent-searches/${item.id}`, null, { headers: headers() }).catch(() => { });
    }
    setQuery(isRTL ? (item.nameAr || item.nameEn) : (item.nameEn || item.name) || '');
    setShowSuggest(false);
    selectPlace(item.id, [item.latitude, item.longitude]);
  };

  /* ── Voice search (Web Speech API — free, browser-native) ── */
  const handleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = isRTL ? 'ar-EG' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      setQuery(text);
      setShowSuggest(true);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };

  /* ── Favourite toggle (shared by nearby cards + place card) ── */
  const toggleFavorite = async (id, currentlyFav, applyLocal) => {
    if (!token()) return;
    const next = !currentlyFav;
    applyLocal(next);
    try {
      if (next) await axios.post(`${API_BASE_URL}/api/v1/users/favorite-places/${id}`, null, { headers: headers() });
      else await axios.delete(`${API_BASE_URL}/api/v1/users/favorite-places/${id}`, { headers: headers() });
    } catch {
      applyLocal(currentlyFav);
    }
  };

  const toggleRecFav = (place) =>
    toggleFavorite(place.id, place.isFavorite, (next) =>
      setRecommended((prev) => prev.map((p) => (p.id === place.id ? { ...p, isFavorite: next } : p))));

  const toggleSelectedFav = () =>
    selected &&
    toggleFavorite(selected.id, selected.isFavorite, (next) =>
      setSelected((prev) => (prev ? { ...prev, isFavorite: next } : prev)));

  const recenter = () => {
    if (userLocation) mapRef.current?.flyTo(userLocation, DEFAULT_ZOOM);
  };

  const clearSelection = () => { setSelected(null); setRoute(null); };

  const routeDrawn = route?.coordinates?.length > 1;
  const routeMid = route?.coordinates?.length
    ? route.coordinates[Math.floor(route.coordinates.length / 2)]
    : null;

  return (
    <div className={`fixed inset-0 overflow-hidden ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <style>{`@keyframes sawahPulse{0%{transform:scale(.6);opacity:.8}100%{transform:scale(2.2);opacity:0}}
        .leaflet-container{background:#0c1220}
        .leaflet-control-zoom{display:none}`}</style>

      {/* Map fills the area to the right of the fixed navbar */}
      <div className="absolute inset-0 ps-[132px]">
        <MapContainer
          center={userLocation || DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          zoomControl={false}
          className="w-full h-full"
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          />
          <MapBridge onReady={handleMapReady} onMoveEnd={handleMoveEnd} />

          {userLocation && <Marker position={userLocation} icon={userIcon()} />}

          {markers.map((m) => (
            <Marker
              key={m.id}
              position={[m.latitude, m.longitude]}
              icon={placeIcon(isRTL ? m.nameAr : m.name, selected?.id === m.id)}
              eventHandlers={{ click: () => selectPlace(m.id, [m.latitude, m.longitude]) }}
            />
          ))}

          {route?.coordinates?.length > 1 && (
            <>
              <Polyline positions={route.coordinates} pathOptions={{ color: '#3aa0ff', weight: 6, opacity: 0.9 }} />
              {routeMid && route.distanceKm != null && (
                <Marker position={routeMid} icon={distanceIcon(`${Math.round(route.distanceKm)} km`)} />
              )}
            </>
          )}
        </MapContainer>
      </div>

      {/* ── Search bar ── */}
      <div className="absolute top-5 z-[1000] left-[156px] right-6">
        <div className="relative max-w-3xl mx-auto">
          <div className="flex items-center gap-3 px-5 py-3 rounded-full bg-[#1a2233]/85 backdrop-blur-md border border-white/15 shadow-xl">
            <i className="fa-solid fa-magnifying-glass text-white/55" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShowSuggest(true); }}
              onFocus={() => setShowSuggest(true)}
              placeholder={isRTL ? 'إلى أين تذهب؟' : 'Where are you going to?'}
              className="flex-1 bg-transparent text-white placeholder-white/45 outline-none text-sm"
            />
            {searching
              ? <i className="fa-solid fa-spinner animate-spin text-white/40" />
              : (
                <button
                  onClick={handleVoice}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${listening ? 'bg-red-500 text-white animate-pulse' : 'bg-white text-[#1a2233] hover:bg-white/90'}`}
                  aria-label="voice-search"
                >
                  <i className="fa-solid fa-microphone text-sm" />
                </button>
              )}
          </div>

          {/* Suggestions dropdown */}
          {showSuggest && query.trim() && (
            <div className="absolute mt-2 left-0 right-0 rounded-2xl bg-[#1a2233]/95 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden max-h-[50vh] overflow-y-auto scrollbar-hide">
              {suggestions.length === 0 && !searching ? (
                <p className="px-5 py-4 text-center text-white/40 text-sm">{isRTL ? 'لا توجد نتائج.' : 'No results.'}</p>
              ) : (
                suggestions.map((item, i) => {
                  const name = isRTL ? (item.nameAr || item.nameEn) : (item.nameEn || item.name);
                  const image = buildImageUrl(item.mainImageUrl) || DEFAULT_PLACE_IMAGE;
                  return (
                    <button
                      key={item.id ?? i}
                      onClick={() => handlePickSuggestion(item)}
                      className="w-full flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/10 transition border-b border-white/[0.06] last:border-0"
                    >
                      <span className="text-white text-sm font-medium truncate text-start flex-1">{name}</span>
                      <div className="w-12 h-9 rounded-lg overflow-hidden border border-white/15 flex-shrink-0">
                        <AuthImage src={image} alt="" fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Floating action buttons ── */}
      <div className="absolute bottom-8 right-6 z-[1000] flex flex-col gap-3">
        {selected && (
          <button onClick={clearSelection}
            className="w-12 h-12 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-lg flex items-center justify-center transition"
            aria-label="clear-route">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        )}
        <button onClick={recenter}
          className="w-12 h-12 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-lg flex items-center justify-center transition disabled:opacity-50"
          disabled={!userLocation}
          aria-label="recenter">
          <i className="fa-solid fa-location-arrow text-lg" />
        </button>
      </div>

      {/* ── Bottom-left panel: Nearby list OR selected place card ── */}
      {/* Hide the card once the route is drawn so it doesn't block the view
          (e.g. while driving) — only the route line + distance pill remain. */}
      <div className="absolute bottom-8 left-[156px] z-[1000] w-[320px] max-w-[calc(100vw-180px)]">
        {!selected ? (
          <RecommendedPanel
            items={recommended}
            loading={recLoading}
            isRTL={isRTL}
            onFav={toggleRecFav}
            onSelect={(p) => selectPlace(p.id, [p.latitude, p.longitude])}
          />
        ) : !routeDrawn ? (
          <PlaceCard
            place={selected}
            route={route}
            routeLoading={routeLoading}
            isRTL={isRTL}
            onFav={toggleSelectedFav}
            onOpen={() => navigate(`/place/${selected.id}`, { state: { place: selected } })}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ── Selected place card (route view) ── */
function PlaceCard({ place, route, routeLoading, isRTL, onFav, onOpen }) {
  return (
    <div className="rounded-3xl overflow-hidden bg-gradient-to-b from-[#7a4a36]/75 to-[#3c5573]/75 backdrop-blur-xl border border-white/15 shadow-2xl">
      <div className="relative h-40 cursor-pointer" onClick={onOpen}>
        <AuthImage src={place.image} alt={place.name} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
        <button onClick={(e) => { e.stopPropagation(); onFav(); }}
          className="absolute top-3 end-3 w-9 h-9 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center hover:bg-black/55 transition">
          <i className={place.isFavorite ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white'} />
        </button>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[#1a2645] font-bold text-lg leading-tight">{isRTL ? place.nameAr : place.name}</h3>
          <StarLine rating={place.rating} count={place.ratingCount} />
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-white/75 text-xs">
          <i className="fa-solid fa-location-dot text-[#E0A88E]" />
          Egypt, {isRTL ? place.governorateAr : place.governorate}
        </p>

        {/* Route info */}
        <div className="mt-3 flex items-center gap-2 text-white">
          <i className="fa-solid fa-car-side text-lg" />
          {routeLoading ? (
            <i className="fa-solid fa-spinner animate-spin text-sm" />
          ) : route ? (
            <span className="font-semibold text-sm">
              {formatDuration(route.durationMin, isRTL) || (isRTL ? 'مسافة مباشرة' : 'Direct distance')}
              {route.distanceKm != null && (
                <span className="text-white/70 font-normal"> ({Math.round(route.distanceKm)} {isRTL ? 'كم' : 'Km'})</span>
              )}
            </span>
          ) : (
            <span className="text-white/60 text-sm">{isRTL ? 'جارٍ حساب المسار…' : 'Calculating route…'}</span>
          )}
        </div>
        {route && Number.isFinite(route.durationMin) && (
          <p className="mt-1 text-white/55 text-xs">
            {isRTL ? 'أسرع مسار رغم الازدحام المعتاد' : 'Fastest route, despite the usual traffic'}
          </p>
        )}

      </div>
    </div>
  );
}

/* ── Recommended Places panel ── */
function RecommendedPanel({ items, loading, isRTL, onFav, onSelect }) {
  return (
    <div className="rounded-3xl bg-gradient-to-b from-[#7a4a36]/70 to-[#3c5573]/70 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden">
      <div className="flex justify-center pt-3 pb-1">
        <span className="w-12 h-1 rounded-full bg-white/40" />
      </div>
      <h3 className="px-4 pb-2 text-[#1a2645] font-bold text-sm">{isRTL ? 'أماكن قريبة' : 'Nearby Places'}</h3>
      <div className="max-h-[46vh] overflow-y-auto scrollbar-hide px-3 pb-3 flex flex-col gap-2">
        {loading ? (
          <div className="py-8 flex justify-center"><i className="fa-solid fa-spinner animate-spin text-white/50 text-xl" /></div>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-white/45 text-sm">{isRTL ? 'لا توجد أماكن قريبة.' : 'No nearby places.'}</p>
        ) : (
          items.map((p) => (
            <button key={p.id} onClick={() => onSelect(p)}
              className="flex items-center gap-3 p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition text-start">
              <div className="w-16 h-14 rounded-xl overflow-hidden flex-shrink-0 border border-white/10">
                <AuthImage src={p.image} alt="" fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-semibold truncate">{isRTL ? p.nameAr : p.name}</p>
                <p className="flex items-center gap-1 text-white/60 text-[11px] truncate">
                  <i className="fa-solid fa-location-dot text-[#E0A88E] text-[9px]" />
                  Egypt, {isRTL ? p.governorateAr : p.governorate}
                </p>
                <StarLine rating={p.rating} count={p.ratingCount} />
              </div>
              <button onClick={(e) => { e.stopPropagation(); onFav(p); }}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition flex-shrink-0">
                <i className={p.isFavorite ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white/70'} />
              </button>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
