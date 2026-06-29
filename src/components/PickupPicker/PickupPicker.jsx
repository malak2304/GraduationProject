import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/*
 * Lets the tourist choose a pickup point on a free Leaflet map (no API key).
 * Tap the map to drop the pin, or use the device location. Reports the chosen
 * coordinates up via onChange({ lat, lng }).
 */

const DEFAULT_CENTER = [31.2001, 29.9187]; // Alexandria — matches the app default

const pinSvg =
  `<svg width="30" height="40" viewBox="0 0 24 24" fill="#E6B27E" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 4px rgba(0,0,0,.55))"><path d="M12 2C7.6 2 4 5.6 4 10c0 5.4 7 11.5 7.3 11.8.4.3.9.3 1.3 0C13 21.5 20 15.4 20 10c0-4.4-3.6-8-8-8z"/><circle cx="12" cy="10" r="3" fill="rgba(0,0,0,.35)"/></svg>`;

const pinIcon = L.divIcon({ className: '', html: pinSvg, iconSize: [30, 40], iconAnchor: [15, 40] });

/* Drop / move the pin wherever the user taps. */
function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/* Recenter the view when `center` changes, and fix tile sizing inside the modal. */
function MapController({ center }) {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(id);
  }, [map]);
  useEffect(() => { if (center) map.setView(center, map.getZoom()); }, [center, map]);
  return null;
}

export default function PickupPicker({ value, onChange, isRTL = false }) {
  const hasValue = value?.lat != null && value?.lng != null;
  const pos = hasValue ? [value.lat, value.lng] : null;
  const [center, setCenter] = useState(pos || DEFAULT_CENTER);
  const [locating, setLocating] = useState(false);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const lat = p.coords.latitude;
        const lng = p.coords.longitude;
        onChange({ lat, lng });
        setCenter([lat, lng]);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-white/85 text-xs font-medium flex items-center gap-1">
          <i className="fa-solid fa-location-dot" /> {isRTL ? 'مكان الاستلام' : 'Pickup location'}
        </span>
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="flex items-center gap-1.5 text-[#E0A88E] hover:text-[#f0c2a5] text-xs font-semibold transition disabled:opacity-60"
        >
          <i className={`fa-solid ${locating ? 'fa-spinner animate-spin' : 'fa-crosshairs'}`} />
          {isRTL ? 'موقعي الحالي' : 'Use my location'}
        </button>
      </div>

      <div className="h-52 rounded-lg overflow-hidden border border-white/25">
        <MapContainer center={center} zoom={13} className="w-full h-full">
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          />
          <ClickHandler onPick={(lat, lng) => onChange({ lat, lng })} />
          <MapController center={center} />
          {pos && <Marker position={pos} icon={pinIcon} />}
        </MapContainer>
      </div>

      <span className="text-white/55 text-[11px]">
        {hasValue
          ? `${isRTL ? 'المحدد:' : 'Selected:'} ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
          : (isRTL ? 'اضغط على الخريطة لتحديد نقطة الاستلام.' : 'Tap the map to set the pickup point.')}
      </span>
    </div>
  );
}
