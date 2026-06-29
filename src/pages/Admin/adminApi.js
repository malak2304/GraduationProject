import axios from 'axios';
import API_BASE_URL from '../../apiConfig';

/* ────────────────────────────────────────────────────────────────────────────
 * Thin axios wrapper for the admin dashboard. Every call carries the bearer
 * token + the ngrok skip header. Helpers below map 1:1 onto the admin endpoints.
 * ──────────────────────────────────────────────────────────────────────────── */

const authHeaders = (extra = {}) => {
  const token = localStorage.getItem('token');
  return {
    'ngrok-skip-browser-warning': 'true',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

const api = axios.create({ baseURL: API_BASE_URL });

/** Unwrap ApiResponse: returns response.data.data when present, else data. */
const unwrap = (res) => res?.data?.data ?? res?.data;

/**
 * Fetch a protected image/file with the bearer token and return a local object
 * URL. Needed because a plain <a href> / <img src> can't send the auth header,
 * so the API would return its ngrok warning or a 401 instead of the file.
 * Remember to URL.revokeObjectURL() it when done.
 */
export const fetchBlobUrl = async (rawUrl) => {
  // The backend may hand back an absolute http:// URL on the same ngrok host.
  // Fetching http from an https page is blocked as mixed content, so rebuild
  // the URL on the canonical (https) API origin before sending the request.
  let url = rawUrl;
  try {
    const u = new URL(rawUrl, API_BASE_URL);
    url = `${API_BASE_URL.replace(/\/$/, '')}${u.pathname}${u.search}`;
  } catch { /* not a parseable URL — use as-is */ }

  const res = await api.get(url, { headers: authHeaders(), responseType: 'blob' });
  // Guard against the API returning an HTML/JSON page (ngrok warning, 401, ...)
  // with a 200 status — that's not an image and must not be opened as one.
  const type = res.data?.type || '';
  if (!type.startsWith('image/')) {
    throw new Error('Response is not an image');
  }
  return URL.createObjectURL(res.data);
};

/** Unwrap a Spring Page into { content, totalElements, totalPages, number }. */
export const unwrapPage = (res) => {
  const d = unwrap(res) || {};
  if (Array.isArray(d)) return { content: d, totalElements: d.length, totalPages: 1, number: 0 };
  return {
    content: Array.isArray(d.content) ? d.content : [],
    totalElements: d.totalElements ?? 0,
    totalPages: d.totalPages ?? 1,
    number: d.number ?? 0,
  };
};

const get = (url, config = {}) => api.get(url, { headers: authHeaders(), ...config });
const del = (url, config = {}) => api.delete(url, { headers: authHeaders(), ...config });
const postJson = (url, body) => api.post(url, body, { headers: authHeaders({ 'Content-Type': 'application/json' }) });
const putJson = (url, body) => api.put(url, body, { headers: authHeaders({ 'Content-Type': 'application/json' }) });
const patch = (url, config = {}) => api.patch(url, null, { headers: authHeaders(), ...config });

/* ──────────────────────────── Dashboard ──────────────────────────── */
export const dashboardApi = {
  // { totalUsers, totalProviders, pendingApprovals, totalPlaces, totalCategories }
  overview: () => get('/api/v1/admin/dashboard/overview').then(unwrap),
};

/* ──────────────────────────── Users ──────────────────────────── */
export const usersApi = {
  list: (page = 0, size = 10) => get('/api/v1/users', { params: { page, size } }).then(unwrapPage),
  getOne: (id) => get(`/api/v1/users/${id}`).then(unwrap),
  search: ({ role, email, page = 0, size = 10 }) =>
    get('/api/v1/users/search', { params: { role, email, page, size } }).then(unwrapPage),
  remove: (id) => del(`/api/v1/users/${id}`),
  // Backend expects the new status as a query param.
  setAccountStatus: (id, status) =>
    patch(`/api/v1/users/${id}/account-status`, { params: { status } }),
};

/* ──────────────────────────── Providers ──────────────────────────── */
export const providersApi = {
  list: ({ status, serviceCode, isAvailable, page = 0, size = 10 }) =>
    get('/api/v1/providers/admin', {
      params: { status, serviceCode, isAvailable, page, size },
    }).then(unwrapPage),
  getOne: (providerId) => get(`/api/v1/providers/admin/${providerId}`).then(unwrap),
  approve: (providerId) => patch(`/api/v1/providers/${providerId}/approve`),
  reject: (providerId, rejectionReason) =>
    patch(`/api/v1/providers/${providerId}/reject`, { params: { rejectionReason } }),
};

/* ──────────────────────────── Places ──────────────────────────── */
export const placesApi = {
  list: (page = 0, size = 10) => get('/api/v1/places', { params: { page, size } }).then(unwrapPage),
  remove: (id) => del(`/api/v1/places/${id}`),
  // Multipart: a JSON "place" part + one or more "images" files.
  create: (place, images) => {
    const fd = new FormData();
    fd.append('place', new Blob([JSON.stringify(place)], { type: 'application/json' }));
    (images || []).forEach((file) => fd.append('images', file));
    return api.post('/api/v1/places', fd, { headers: authHeaders() });
  },
};

/* ──────────────────────────── Categories ──────────────────────────── */
export const categoriesApi = {
  list: () => get('/api/v1/categories').then(unwrap),
  getOne: (id) => get(`/api/v1/categories/${id}`).then(unwrap),
  remove: (id) => del(`/api/v1/categories/${id}`),
  // Both create and update are multipart: a JSON "category" part + optional
  // "image" file. The endpoints reject application/json.
  create: (category, image) => categoryFormRequest('post', '/api/v1/categories', category, image),
  update: (id, category, image) => categoryFormRequest('put', `/api/v1/categories/${id}`, category, image),
};

function categoryFormRequest(method, url, category, image) {
  const fd = new FormData();
  fd.append('category', new Blob([JSON.stringify(category)], { type: 'application/json' }));
  if (image) fd.append('image', image);
  return api[method](url, fd, { headers: authHeaders() });
}

/* ──────────────────────────── Services ──────────────────────────── */
export const servicesApi = {
  list: () => get('/api/v1/services').then(unwrap),
  getOne: (id) => get(`/api/v1/services/${id}`).then(unwrap),
  create: (body) => postJson('/api/v1/services', body), // { nameAr, nameEn, code }
  update: (id, body) => putJson(`/api/v1/services/${id}`, body),
  remove: (id) => del(`/api/v1/services/${id}`),
};

/* ──────────────────────────── Languages ──────────────────────────── */
export const languagesApi = {
  list: () => get('/api/v1/languages').then(unwrap),
  getOne: (id) => get(`/api/v1/languages/${id}`).then(unwrap),
  create: (body) => postJson('/api/v1/languages', body), // { nameAr, nameEn, code }
  update: (id, body) => putJson(`/api/v1/languages/${id}`, body),
  remove: (id) => del(`/api/v1/languages/${id}`),
};

/* ──────────────────────────── Issues ──────────────────────────── */
export const issuesApi = {
  // Optional status filter ∈ OPEN | UNDER_INVESTIGATION | RESOLVED | CLOSED.
  list: (status) => get('/api/v1/issues/admin', { params: { status: status || undefined } }).then(unwrap),
  setStatus: (issueNumber, status) =>
    patch('/api/v1/issues/admin', { params: { issueNumber, status } }),
};

export const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED', 'BANNED'];
export const PROVIDER_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
export const SERVICE_CODES = ['GUIDE', 'TRANSLATOR', 'DRIVER'];
export const ISSUE_STATUSES = ['OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'CLOSED'];
