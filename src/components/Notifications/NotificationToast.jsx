import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../context/NotificationsContext';

/*
 * Instant in-app banner shown when a real-time notification arrives.
 * Slides in from the top; clicking it opens the Notification Center.
 */
export default function NotificationToast() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
  const { toast, dismissToast } = useNotifications();

  if (!toast) return null;

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="fixed top-5 left-1/2 -translate-x-1/2 z-[200] w-[92%] max-w-md animate-in fade-in slide-in-from-top-4 duration-300"
    >
      <div
        onClick={() => { dismissToast(); navigate('/notifications'); }}
        className="cursor-pointer flex items-start gap-3 rounded-2xl bg-gradient-to-b from-[#7a4a36]/95 to-[#2f4159]/95 backdrop-blur-xl border border-white/15 shadow-2xl p-4"
      >
        <div className="w-9 h-9 shrink-0 rounded-full bg-white/15 flex items-center justify-center">
          <i className="fa-solid fa-bell text-amber-300" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-sm truncate">{toast.title}</p>
          {toast.body && <p className="text-white/75 text-xs mt-0.5 line-clamp-2">{toast.body}</p>}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); dismissToast(); }}
          className="shrink-0 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 transition"
          aria-label="dismiss"
        >
          <i className="fa-solid fa-xmark text-xs" />
        </button>
      </div>
    </div>
  );
}
