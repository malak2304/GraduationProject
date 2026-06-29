import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchRoute, haversineKm, formatDuration } from '../../utils/placeApi';

/*
 * Shows the tourist's pickup point on a calm, light Leaflet map (CARTO Positron,
 * no API key). "Show Directions" grabs the provider's current location and draws
 * the driving route (free OSRM) between the provider and the pickup point.
 */

const pin = (fill) =>
  `<svg width="32" height="42" viewBox="0 0 24 24" fill="${fill}" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 4px rgba(0,0,0,.4))"><path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 7 11.5 7.3 11.8.4.3.9.3 1.3 0C13 21.5 20 15.4 20 10c0-4.4-3.6-8-8-8z"/><circle cx="12" cy="10" r="3" fill="rgba(255,255,255,.55)"/></svg>`;

const pickupIcon = L.divIcon({ className: '', html: pin('#C2410C'), iconSize: [32, 42], iconAnchor: [16, 42] });

const providerIcon = L.divIcon({
  className: '',
  html:
    `<div style="position:relative;width:18px;height:18px">` +
    `<span style="position:absolute;inset:-8px;border-radius:50%;background:rgba(37,99,235,.25)"></span>` +
    `<span style="position:absolute;inset:0;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.4)"></span>` +
    `</div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/* Fit the view to the relevant points and fix tile sizing inside the modal. */
function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => {
      map.invalidateSize();
      if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [45, 45] });
      else if (points.length === 1) map.setView(points[0], 15);
    }, 150);
    return () => clearTimeout(id);
  }, [map, points]);
  return null;
}

export default function PickupMapModal({ lat, lng, isRTL = false, onClose }) {
  const pickup = [Number(lat), Number(lng)];
  const valid = Number.isFinite(pickup[0]) && Number.isFinite(pickup[1]);

  const [providerLoc, setProviderLoc] = useState(null);
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const showDirections = () => {
    if (!navigator.geolocation) {
      setError(isRTL ? 'تحديد الموقع غير مدعوم في متصفحك.' : 'Geolocation is not supported by your browser.');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const from = [p.coords.latitude, p.coords.longitude];
        setProviderLoc(from);
        const r = await fetchRoute(from, pickup); // null if OSRM is unavailable
        setRoute(r);
        setLoading(false);
      },
      () => {
        setError(isRTL ? 'تعذّر الوصول لموقعك. فعّل صلاحية الموقع.' : 'Could not get your location. Please allow location access.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  // Route polyline if OSRM returned one, else a straight line to the pickup.
  const line = route?.coordinates?.length > 1
    ? route.coordinates
    : (providerLoc ? [providerLoc, pickup] : null);

  const boundsPoints = providerLoc ? [providerLoc, pickup] : [pickup];

  const distanceKm = route?.distanceKm ?? (providerLoc ? haversineKm(providerLoc, pickup) : null);
  const durationText = route?.durationMin != null ? formatDuration(route.durationMin, isRTL) : '';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-3xl bg-gradient-to-b from-[#7a4a36]/90 to-[#2f4159]/90 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h3 className="flex items-center gap-2 text-white font-bold text-base">
            <i className="fa-solid fa-location-dot text-[#E0A88E]" />
            {isRTL ? 'مكان الاستلام' : 'Pickup Location'}
          </h3>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-white/20 transition"
            aria-label="close"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Map */}
        <div className="h-[360px] w-full">
          {valid ? (
            <MapContainer center={pickup} zoom={14} zoomControl className="w-full h-full">
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
              />
              <FitBounds points={boundsPoints} />
              <Marker position={pickup} icon={pickupIcon} />
              {providerLoc && <Marker position={providerLoc} icon={providerIcon} />}
              {line && (
                <Polyline positions={line} pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85 }} />
              )}
            </MapContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-white/60 text-sm">
              {isRTL ? 'لا توجد إحداثيات لهذا الطلب.' : 'No pickup coordinates for this request.'}
            </div>
          )}
        </div>

        {/* Footer */}
        {valid && (
          <div className="px-5 py-4">
            {providerLoc ? (
              <div className="flex items-center justify-center gap-5 text-white text-sm">
                {distanceKm != null && (
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-route text-[#7CC2FF]" />
                    {distanceKm.toFixed(1)} {isRTL ? 'كم' : 'km'}
                  </span>
                )}
                {durationText && (
                  <span className="flex items-center gap-2">
                    <i className="fa-regular fa-clock text-[#7CC2FF]" />
                    {durationText}
                  </span>
                )}
                {distanceKm == null && (
                  <span className="text-white/60">{isRTL ? 'تم تحديد موقعك.' : 'Your location is set.'}</span>
                )}
              </div>
            ) : (
              <button
                onClick={showDirections}
                disabled={loading}
                className="flex items-center justify-center gap-2 w-full rounded-full py-2.5 text-sm font-semibold text-white bg-[#4B698B] hover:bg-[#3c5573] transition disabled:opacity-60"
              >
                <i className={`fa-solid ${loading ? 'fa-spinner animate-spin' : 'fa-diamond-turn-right'}`} />
                {loading
                  ? (isRTL ? 'جاري تحديد المسار...' : 'Finding route...')
                  : (isRTL ? 'عرض الاتجاهات' : 'Show Directions')}
              </button>
            )}
            {error && <p className="text-red-300 text-xs mt-2 text-center">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
