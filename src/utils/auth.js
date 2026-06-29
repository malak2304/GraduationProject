/* ────────────────────────────────────────────────────────────────────────────
 * Small auth/role helpers. Roles can arrive in several shapes depending on the
 * endpoint: a string array (["ADMIN"]), prefixed (["ROLE_ADMIN"]), or an array
 * of objects ({ name } / { authority }). These normalise all of that.
 * ──────────────────────────────────────────────────────────────────────────── */

const normalizeRoles = (raw) => {
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return arr
    .map((r) => (typeof r === 'string' ? r : r?.name || r?.authority || r?.role || ''))
    .filter(Boolean)
    .map((s) => s.toUpperCase());
};

/** Pull a normalized role list out of a login/user response payload. */
export const extractRoles = (data) => {
  if (!data) return [];
  const user = data.roles || data.authorities || data.role ? data : data.data || data;
  return normalizeRoles(user?.roles ?? user?.authorities ?? user?.role);
};

export const rolesAreAdmin = (roles) => normalizeRoles(roles).some((r) => r.includes('ADMIN'));
export const rolesAreProvider = (roles) => normalizeRoles(roles).some((r) => r.includes('PROVIDER'));

/** Persist the roles from a login response so guards can check them later. */
export const storeRoles = (loginData) => {
  const roles = extractRoles(loginData);
  localStorage.setItem('roles', JSON.stringify(roles));
  return roles;
};

export const getStoredRoles = () => {
  try { return JSON.parse(localStorage.getItem('roles') || '[]'); } catch { return []; }
};

export const isStoredAdmin = () => rolesAreAdmin(getStoredRoles());

export const clearAuth = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('roles');
};
