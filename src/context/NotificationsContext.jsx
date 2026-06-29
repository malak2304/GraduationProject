/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getNotifications, getUnreadCount, markNotificationRead, formatNotification,
} from '../utils/notificationsApi';
import { connectNotificationsSocket, disconnectNotificationsSocket } from '../utils/notificationSocket';

/*
 * Central store for the in-app notification system. Provides:
 *   - notifications  : localized history list (newest first)
 *   - unreadCount    : badge number
 *   - toast          : the latest real-time notification (for the banner)
 *   - markRead(id)   : mark one as read (REST + local state)
 *   - refresh()      : reload list + count from REST
 * It also opens the STOMP socket once and pushes live notifications into state.
 */

const NotificationsContext = createContext(null);

const EMPTY = { notifications: [], unreadCount: 0, toast: null, refresh: () => {}, markRead: () => {}, dismissToast: () => {} };
export const useNotifications = () => useContext(NotificationsContext) || EMPTY;

export function NotificationsProvider({ children }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);          // newest live notification
  const clientRef = useRef(null);
  const toastTimer = useRef(null);

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  /* ── Load history + unread count from REST. ── */
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const [list, count] = await Promise.all([
        getNotifications(lang).catch(() => []),
        getUnreadCount(lang).catch(() => 0),
      ]);
      setNotifications(list.map((n) => formatNotification(n, t)));
      setUnreadCount(count);
    } catch (err) {
      console.warn('Notifications load error:', err.message);
    }
  }, [lang, token, t]);

  // Load history/count on mount and whenever the language or token changes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);

  /* ── Open the real-time socket once we have a token. ── */
  useEffect(() => {
    if (!token) return undefined;

    const client = connectNotificationsSocket({
      token,
      onMessage: (raw) => {
        const n = formatNotification(raw, t);
        // Prepend to the list (de-dupe by id) and bump the badge.
        setNotifications((prev) => {
          if (n.id != null && prev.some((p) => p.id === n.id)) return prev;
          return [n, ...prev];
        });
        if (!n.isRead) setUnreadCount((c) => c + 1);
        // Surface the instant in-app banner, auto-hiding after 6s.
        setToast(n);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 6000);
      },
    });
    clientRef.current = client;

    return () => {
      clearTimeout(toastTimer.current);
      disconnectNotificationsSocket(clientRef.current);
      clientRef.current = null;
    };
  }, [token, t]);

  /* ── Mark a single notification as read. ── */
  const markRead = useCallback(async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationRead(lang, id);
    } catch (err) {
      console.warn('Mark-read error:', err.message);
    }
  }, [lang]);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const value = {
    notifications, unreadCount, toast,
    refresh, markRead, dismissToast,
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}
