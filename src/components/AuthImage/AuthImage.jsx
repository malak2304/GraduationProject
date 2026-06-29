import React, { useEffect, useState } from 'react';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders } from '../../utils/placeApi';

/**
 * Images hosted on the backend can't be loaded with a plain <img src> because
 * the free ngrok tunnel returns an HTML "browser warning" page for any browser
 * request that doesn't carry the `ngrok-skip-browser-warning` header — and an
 * <img> tag can't send custom headers. So a direct <img> gets HTML instead of
 * the binary image and the load fails.
 *
 * AuthImage fetches such URLs through axios (which DOES send the header), turns
 * the binary response into a blob object URL, and feeds that to <img>. External
 * URLs (Unsplash, blob:, data:) are passed straight through untouched.
 *
 * It also rewrites STALE ngrok origins: the free tunnel domain changes on every
 * restart, so image URLs saved in the DB may point at a dead tunnel. Any ngrok
 * host is rewritten to the current API_BASE_URL before fetching.
 *
 * Results are cached per-URL for the session so each image is fetched once.
 */

// Current backend origin (scheme + host), used to rewrite stale ngrok hosts.
let BACKEND_ORIGIN = API_BASE_URL;
try { BACKEND_ORIGIN = new URL(API_BASE_URL).origin; } catch { /* keep as-is */ }

/**
 * Normalise a raw image URL:
 * - relative path → leave as-is (buildImageUrl already prefixes these)
 * - any ngrok host (possibly stale) → swap origin for the current backend
 * - everything else (Unsplash, blob:, data:) → unchanged
 */
const normalizeSrc = (raw) => {
  if (typeof raw !== 'string' || !raw) return raw;
  let u;
  try { u = new URL(raw); } catch { return raw; } // relative or unparseable
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return raw; // blob:/data:
  if (u.hostname.includes('ngrok')) return `${BACKEND_ORIGIN}${u.pathname}${u.search}`;
  return raw;
};

/** True for URLs that must be proxied through axios (backend-hosted). */
const needsProxy = (src) =>
  typeof src === 'string' && src.startsWith(BACKEND_ORIGIN);

// url -> objectURL string, or a Promise resolving to one while in flight.
const cache = new Map();

function loadBlobUrl(url) {
  const existing = cache.get(url);
  if (existing) return Promise.resolve(existing);

  const promise = (async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get(url, {
      responseType: 'blob',
      headers: getApiHeaders('en', token),
    });
    // Guard: a non-image blob means we got an HTML warning/error page, not the
    // actual file — treat that as a failure so the caller can fall back.
    const type = res.data?.type || '';
    if (type && !type.startsWith('image/')) {
      throw new Error(`Unexpected content-type: ${type}`);
    }
    return URL.createObjectURL(res.data);
  })();

  cache.set(url, promise);
  promise.then(
    (objUrl) => cache.set(url, objUrl),
    () => cache.delete(url),
  );
  return promise;
}

/** Already-resolved blob URL for this source, if cached; null otherwise. */
const cachedBlob = (src) => {
  const v = cache.get(src);
  return typeof v === 'string' ? v : null;
};

export default function AuthImage({
  src: rawSrc,
  fallbackSrc = null,
  placeholder = null,
  alt = '',
  className = '',
  ...rest
}) {
  const src = normalizeSrc(rawSrc);
  const proxied = needsProxy(src);

  // Result of the async blob fetch, tagged with the src it belongs to so a
  // stale result from a previous src is ignored during render.
  const [state, setState] = useState({ src: null, blobUrl: null, failed: false });
  // Set when the rendered <img> itself fails to load (bad blob, dead external).
  const [imgError, setImgError] = useState(null); // holds the src that failed

  useEffect(() => {
    if (!proxied) return undefined;
    let active = true;
    loadBlobUrl(src)
      .then((objUrl) => { if (active) setState({ src, blobUrl: objUrl, failed: false }); })
      .catch(() => { if (active) setState({ src, blobUrl: null, failed: true }); });
    return () => { active = false; };
  }, [src, proxied]);

  // Work out what to show this render without calling setState.
  let imageSrc = null;
  let failed = imgError === src; // <img> onError already fired for this src
  if (!src) {
    failed = true;
  } else if (proxied) {
    if (state.src === src) {
      imageSrc = state.blobUrl;
      failed = failed || state.failed;
    } else {
      imageSrc = cachedBlob(src); // null while the fetch is still in flight
    }
  } else {
    imageSrc = src; // external URL — load directly
  }

  if (failed) {
    if (fallbackSrc) {
      return <img src={fallbackSrc} alt={alt} className={className} {...rest} />;
    }
    return placeholder;
  }

  if (!imageSrc) {
    return placeholder;
  }

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      onError={() => setImgError(src)}
      {...rest}
    />
  );
}
