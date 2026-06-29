import React from 'react';
import { Navigate } from 'react-router-dom';
import { isStoredAdmin } from '../../utils/auth';

/**
 * Guards the admin dashboard. Access is allowed only when there's a token and
 * the roles captured at login include ADMIN. We check the stored roles rather
 * than /users/me because that endpoint doesn't return roles. Non-admins and
 * unauthenticated visitors are sent to the login page.
 */
export default function AdminRoute({ children }) {
  const hasToken = Boolean(localStorage.getItem('token'));
  if (!hasToken || !isStoredAdmin()) return <Navigate to="/login" replace />;
  return children;
}
