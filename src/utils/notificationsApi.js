import axios from 'axios';
import API_BASE_URL from '../apiConfig';
import { getApiHeaders } from './placeApi';

/*
 * Notifications REST service.
 * Base prefix: /api/v1/notifications
 * All successful responses are wrapped in the ApiResponse envelope { data, ... }.
 */

const token = () => localStorage.getItem('token');
const headers = (lang) => getApiHeaders(lang, token());

/** Unwrap the ApiResponse envelope. */
const unwrap = (res) => res.data?.data ?? res.data;

/* ───────────────────────── REST endpoints ───────────────────────── */

/** GET /me — paginated notification history (Page<Notification>). */
export const getNotifications = async (lang, page = 0, size = 20) => {
  const payload = unwrap(await axios.get(`${API_BASE_URL}/api/v1/notifications/me`, {
    params: { page, size },
    headers: headers(lang),
  }));
  // Spring Page → use .content; otherwise assume a plain array.
  return Array.isArray(payload) ? payload : (payload?.content || []);
};

/** GET /me/unread-count — initial unread badge number (Long). */
export const getUnreadCount = async (lang) => {
  const payload = unwrap(await axios.get(`${API_BASE_URL}/api/v1/notifications/me/unread-count`, {
    headers: headers(lang),
  }));
  return Number(payload) || 0;
};

/** PUT /{notificationId}/read — mark a single notification as read. */
export const markNotificationRead = async (lang, notificationId) =>
  unwrap(await axios.put(`${API_BASE_URL}/api/v1/notifications/${notificationId}/read`, null, {
    headers: headers(lang),
  }));

/* ─────────────────────── i18n / payload helpers ─────────────────────── */

/**
 * bodyArgs arrives either as a serialized JSON string ('["Ahmed","Tour"]')
 * or already as an array. Always return a plain string[].
 */
export const parseBodyArgs = (raw) => {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [String(parsed)];
    } catch {
      return [raw]; // not JSON — treat the whole string as a single arg
    }
  }
  return [];
};

/** Inject args into a "%s"-style template, one per placeholder, in order. */
export const injectArgs = (template, args) => {
  let i = 0;
  return String(template).replace(/%s/g, () => (i < args.length ? args[i++] : '%s'));
};

/**
 * Resolve a server translation KEY to text. Returns the fallback when the key
 * is missing locally (i18next returns the key unchanged for misses).
 */
const translateKey = (t, key, fallback = '') => {
  if (!key) return fallback;
  const text = t(key);
  return text === key ? fallback : text;
};

/**
 * Normalize a raw notification (REST or WebSocket) into the shape the UI uses,
 * with title/body already localized via the current i18n language.
 *   t — the i18next translate function (from useTranslation()).
 */
export const formatNotification = (n, t) => {
  const args = parseBodyArgs(n?.bodyArgs ?? n?.args ?? n?.titleArgs);
  const titleTemplate = translateKey(t, n?.titleKey, t('notifications.fallbackTitle'));
  const bodyTemplate = translateKey(t, n?.bodyKey, '');
  return {
    id: n?.id,
    userId: n?.userId,
    bookingId: n?.bookingId ?? null,
    titleKey: n?.titleKey,
    bodyKey: n?.bodyKey,
    title: injectArgs(titleTemplate, args),
    body: bodyTemplate ? injectArgs(bodyTemplate, args) : '',
    args, // raw dynamic values, e.g. [providerName, tourName]
    // The REST list serializes the flag as `read`; the socket payload as `isRead`.
    isRead: Boolean(n?.isRead ?? n?.read ?? false),
    createdAt: n?.createdAt || null,
  };
};
