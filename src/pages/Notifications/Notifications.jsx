import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { useNotifications } from '../../context/NotificationsContext';
import AuthImage from '../../components/AuthImage/AuthImage';
import { confirmBookingCompletion, createProviderReview, getBookingProviderImage } from '../Requests/bookings';

/** ISO timestamp → short relative time, localized. */
const relativeTime = (iso, isRTL) => {
  if (!iso) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (Number.isNaN(diffMin)) return '';
  if (diffMin < 1) return isRTL ? 'الآن' : 'Now';
  if (diffMin < 60) return isRTL ? `منذ ${diffMin} د` : `${diffMin}m ago`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return isRTL ? `منذ ${h} س` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return isRTL ? `منذ ${d} ي` : `${d}d ago`;
};

/** Tour-completion notifications get Confirm / Report actions. */
const isTourCompletion = (n) => /tour_completion|completion/i.test(`${n?.titleKey || ''} ${n?.bodyKey || ''}`);

export default function Notifications() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { notifications, markRead } = useNotifications();

  const [modal, setModal] = useState(null);      // 'report' | 'rate' | null
  const [selected, setSelected] = useState(null); // the notification in focus

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  const openRate = async (n) => {
    setSelected(n);
    setModal('rate');
    // The provider avatar isn't in the notification — resolve it for the modal.
    const img = await getBookingProviderImage(i18n.language, n.bookingId);
    if (img) setSelected((cur) => (cur && cur.id === n.id ? { ...cur, providerImage: img } : cur));
  };
  const closeModal = () => { setModal(null); setSelected(null); };

  /* Mark a notification as read on tap (REST + local state via context). */
  const handleOpen = (n) => { if (n.id != null && !n.isRead) markRead(n.id); };

  /* Report an Issue → go to the Issues page and open a "new issue" form there,
     passing the booking + notification so it can mark this one read on submit. */
  const handleReport = (n) =>
    navigate('/issues', { state: { reportBooking: { bookingId: n.bookingId, notificationId: n.id } } });

  return (
    <div
      className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      {/* Content */}
      <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col grow px-10 py-8`}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <h1 className="text-2xl font-bold text-white">{isRTL ? 'الإشعارات' : 'Notification'}</h1>
        </div>

        {/* Notifications */}
        {notifications.length === 0 ? (
          <div className="grow flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <i className="fa-regular fa-bell text-white/30 text-3xl" />
            </div>
            <p className="text-white/50">{isRTL ? 'لا توجد إشعارات.' : 'No notifications.'}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-5 max-w-3xl">
            {notifications.map((n) => (
              <NotificationCard
                key={n.id}
                n={n}
                isRTL={isRTL}
                onOpen={() => handleOpen(n)}
                onConfirm={() => openRate(n)}
                onReport={() => handleReport(n)}
              />
            ))}
          </div>
        )}
      </div>

      {modal === 'rate' && (
        <RateExperienceModal
          notification={selected}
          isRTL={isRTL}
          onConfirm={async ({ stars, comment }) => {
            // Confirm the tour completion, save the provider review (this is what
            // appears on the provider's profile), then mark the notification read.
            if (selected?.bookingId) {
              await confirmBookingCompletion(i18n.language, selected.bookingId);
              await createProviderReview(i18n.language, selected.bookingId, { stars, comment });
            }
            if (selected?.id != null) markRead(selected.id);
          }}
          onClose={closeModal}
        />
      )}
    </div>
  );
}

/* ──────────────────────────── Notification card ──────────────────────────── */
function NotificationCard({ n, isRTL, onOpen, onConfirm, onReport }) {
  // Actions only show while the notification is still unread/unactioned.
  const showActions = isTourCompletion(n) && !n.isRead;
  return (
    <div
      onClick={showActions ? undefined : onOpen}
      className={`relative rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border shadow-lg p-6 transition ${
        n.isRead ? 'border-white/10 opacity-80' : 'border-white/30'
      }`}
    >
      {/* Unread dot */}
      {!n.isRead && <span className="absolute top-6 ltr:left-3 rtl:right-3 w-2 h-2 rounded-full bg-amber-400" />}

      <span className="absolute top-5 ltr:right-6 rtl:left-6 text-white/55 text-xs">
        {relativeTime(n.createdAt, isRTL)}
      </span>

      <h3 className="text-white font-bold text-base mb-1.5 pe-16">{n.title}</h3>
      {n.body && <p className="text-white/75 text-sm leading-relaxed mb-5 max-w-lg">{n.body}</p>}

      {showActions && (
        <div className="flex flex-col gap-3 max-w-md">
          <button
            onClick={(e) => { e.stopPropagation(); onConfirm(); }}
            className="w-full rounded-full py-2.5 text-sm font-semibold text-white bg-[#4B698B] hover:bg-[#3c5573] transition"
          >
            {isRTL ? 'تأكيد الإنهاء' : 'Confirm Completion'}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onReport(); }}
            className="w-full rounded-full py-2.5 text-sm font-semibold text-white bg-[#c0564b] hover:bg-[#a8453c] transition"
          >
            {isRTL ? 'الإبلاغ عن مشكلة' : 'Report an Issue'}
          </button>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────── Rate Your Experience modal ──────────────────────────── */
function RateExperienceModal({ notification, isRTL, onConfirm, onClose }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  // The provider name is the first dynamic arg of a tour-completion notification.
  const providerName = notification?.args?.[0] || (isRTL ? 'مقدم الخدمة' : 'your provider');

  const handleSubmit = async () => {
    if (submitting || done) return;
    if (rating < 1) {
      setError(isRTL ? 'برجاء اختيار عدد النجوم.' : 'Please select a star rating.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      // Confirm completion + save the review + mark the notification read.
      await onConfirm?.({ stars: rating, comment: comment.trim() });
      setDone(true);
      setTimeout(onClose, 1200);
    } catch (err) {
      console.warn('Confirm/review error:', err.message);
      setError(isRTL ? 'تعذّر إرسال التقييم. حاول مرة أخرى.' : 'Could not submit your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell isRTL={isRTL} onClose={onClose}>
      <h3 className="text-white font-bold text-lg text-center mb-5">
        {isRTL ? 'قيّم تجربتك' : 'Rate Your Experience'}
      </h3>

      <div className="flex flex-col items-center gap-2 mb-5">
        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white/30 bg-white/10 flex items-center justify-center">
          <AuthImage
            src={notification?.providerImage}
            alt={providerName}
            className="w-full h-full object-cover"
            placeholder={<i className="fa-solid fa-user text-white/50 text-3xl" />}
          />
        </div>
        <p className="text-white font-semibold">{providerName}</p>
      </div>

      {/* Stars */}
      <div className="flex items-center justify-center gap-2 mb-4">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onClick={() => setRating(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            className="text-2xl transition"
            aria-label={`${star} ${isRTL ? 'نجوم' : 'stars'}`}
          >
            <i className={`${(hover || rating) >= star ? 'fa-solid text-amber-400' : 'fa-regular text-white/50'} fa-star`} />
          </button>
        ))}
      </div>

      <p className="text-white/80 text-sm text-center mb-3">
        {isRTL
          ? `كيف كانت تجربتك مع ${providerName}؟`
          : `How Was your experience with ${providerName}?`}
      </p>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={4}
        placeholder={isRTL ? 'برجاء تقديم مزيد من التفاصيل' : 'Please provide more details about the issue'}
        className="w-full resize-none rounded-2xl bg-white/10 border border-white/20 px-4 py-3 text-white text-sm placeholder-white/40 focus:outline-none focus:border-white/50 transition"
      />

      {error && <p className="text-red-300 text-xs mt-2 text-center">{error}</p>}
      {done && <p className="text-emerald-300 text-sm mt-2 text-center">{isRTL ? 'شكراً على تقييمك!' : 'Thanks for your review!'}</p>}

      <button
        onClick={handleSubmit}
        disabled={submitting || done}
        className="w-full rounded-full py-2.5 mt-6 text-sm font-semibold text-white bg-[#4B698B] hover:bg-[#3c5573] transition disabled:opacity-60"
      >
        {submitting ? (isRTL ? 'جاري التأكيد...' : 'Confirming...') : (isRTL ? 'إرسال التقييم' : 'Submit Review')}
      </button>
    </ModalShell>
  );
}

/* ──────────────────────────── Shared modal shell ──────────────────────────── */
function ModalShell({ children, isRTL, onClose, title }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#7a4a36]/90 to-[#2f4159]/90 backdrop-blur-xl border border-white/15 shadow-2xl p-7">
        <div className="flex items-center gap-3 mb-5">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-white/20 transition"
            aria-label="close"
          >
            <i className="fa-solid fa-xmark" />
          </button>
          {title && <span className="text-white/80 text-sm font-medium">{title}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}
