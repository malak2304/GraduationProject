import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { getApiHeaders, buildImageUrl, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { useNotifications } from '../../context/NotificationsContext';

const TABS = [
  { key: 'all',           en: 'All Issues',          ar: 'كل المشاكل' },
  { key: 'opened',        en: 'Opened',              ar: 'مفتوحة'      },
  { key: 'investigation', en: 'Under Investigation', ar: 'قيد التحقيق' },
  { key: 'resolved',      en: 'Resolved',            ar: 'تم حلها'     },
  { key: 'closed',        en: 'Closed',              ar: 'مغلقة'       },
];

/* Maps every backend status onto a display label, colour and a tab group. */
const STATUS_META = {
  OPEN:                { en: 'Opened',              ar: 'مفتوحة',     group: 'opened',   cls: 'bg-sky-400/15 text-sky-200 border-sky-300/30'        },
  OPENED:              { en: 'Opened',              ar: 'مفتوحة',     group: 'opened',   cls: 'bg-sky-400/15 text-sky-200 border-sky-300/30'        },
  UNDER_INVESTIGATION: { en: 'Under Investigation', ar: 'قيد التحقيق', group: 'investigation', cls: 'bg-amber-400/15 text-amber-200 border-amber-300/30'  },
  IN_PROGRESS:         { en: 'Under Investigation', ar: 'قيد التحقيق', group: 'investigation', cls: 'bg-amber-400/15 text-amber-200 border-amber-300/30'  },
  RESOLVED:            { en: 'Resolved',            ar: 'تم الحل',    group: 'resolved', cls: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30' },
  CLOSED:              { en: 'Closed',              ar: 'مغلقة',      group: 'closed',   cls: 'bg-white/10 text-white/60 border-white/20'           },
};

const normalizeStatus = (status) =>
  (status || '').toString().trim().toUpperCase().replace(/[\s-]+/g, '_');

export default function Issues() {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const { markRead } = useNotifications();

  const [activeTab, setActiveTab] = useState('all');
  const [issues, setIssues] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  // When arriving from a notification's "Report an Issue" button.
  const [reportBooking, setReportBooking] = useState(location.state?.reportBooking || null);

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  const fetchIssues = useCallback(async () => {
    setIsLoading(true);
    setError('');
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/issues/me`, {
        headers: getApiHeaders(i18n.language, token),
      });
      const data = res.data?.data ?? res.data;
      setIssues(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Issues fetch error:', err.message);
      setError(isRTL ? 'تعذّر تحميل المشاكل. حاول مرة أخرى.' : 'Could not load issues. Please try again.');
      setIssues([]);
    } finally {
      setIsLoading(false);
    }
  }, [i18n.language, isRTL]);

  useEffect(() => { fetchIssues(); }, [fetchIssues]);

  /* Called after a new issue is submitted from the report form. */
  const handleIssueCreated = (notificationId) => {
    if (notificationId != null) markRead(notificationId);
    setReportBooking(null);
    // Clear the navigation state so a refresh won't re-open the form.
    navigate('/issues', { replace: true });
    fetchIssues();
  };

  const visibleIssues = activeTab === 'all'
    ? issues
    : issues.filter((it) => (STATUS_META[normalizeStatus(it.issueStatus ?? it.status)]?.group) === activeTab);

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
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <h1 className="text-2xl font-bold text-white">{isRTL ? 'المشاكل' : 'Issues'}</h1>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 mb-6 max-w-3xl">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-white text-[#2F5585] shadow'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {isRTL ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        {/* States */}
        {isLoading ? (
          <div className="grow flex items-center justify-center">
            <i className="fa-solid fa-spinner animate-spin text-white/70 text-3xl" />
          </div>
        ) : error ? (
          <div className="grow flex flex-col items-center justify-center gap-3 text-center">
            <i className="fa-solid fa-triangle-exclamation text-white/30 text-3xl" />
            <p className="text-white/60">{error}</p>
          </div>
        ) : visibleIssues.length === 0 ? (
          <div className="grow flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <i className="fa-solid fa-circle-exclamation text-white/30 text-3xl" />
            </div>
            <p className="text-white/50">{isRTL ? 'لا توجد مشاكل هنا.' : 'No issues here.'}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4 max-w-4xl">
            {visibleIssues.map((issue, idx) => (
              <IssueCard key={issue.issueNumber || idx} issue={issue} isRTL={isRTL} />
            ))}
          </div>
        )}
      </div>

      {/* New-issue form, opened from a notification's "Report an Issue" button */}
      {reportBooking && (
        <CreateIssueModal
          isRTL={isRTL}
          lang={i18n.language}
          bookingId={reportBooking.bookingId}
          onCreated={() => handleIssueCreated(reportBooking.notificationId)}
          onClose={() => { setReportBooking(null); navigate('/issues', { replace: true }); }}
        />
      )}
    </div>
  );
}

/* ──────────────────────────── Create Issue modal ──────────────────────────── */
function CreateIssueModal({ isRTL, lang, bookingId, onCreated, onClose }) {
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    if (!description.trim()) {
      setError(isRTL ? 'برجاء كتابة تفاصيل المشكلة.' : 'Please describe the issue.');
      return;
    }
    setSubmitting(true);
    setError('');
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${API_BASE_URL}/api/v1/issues`,
        { bookingId, description: description.trim() },
        { headers: getApiHeaders(lang, token) }
      );
      setDone(true);
      // Mark the source notification as read + reload the list.
      setTimeout(onCreated, 900);
    } catch (err) {
      console.warn('Report issue error:', err.message);
      setError(isRTL ? 'تعذّر إرسال البلاغ. حاول مرة أخرى.' : 'Could not submit the report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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
          <span className="text-white/80 text-sm font-medium">{isRTL ? 'الإبلاغ عن مشكلة' : 'Report an Issue'}</span>
        </div>

        <label className="block text-white/85 text-sm mb-3">
          {isRTL ? 'صف المشكلة....' : 'Describe The Issue....'}
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={6}
          placeholder={isRTL ? 'برجاء تقديم مزيد من التفاصيل عن المشكلة' : 'Please provide more details about the issue'}
          className="w-full resize-none rounded-2xl bg-white/10 border border-white/20 px-4 py-3 text-white text-sm placeholder-white/40 focus:outline-none focus:border-white/50 transition"
        />

        {error && <p className="text-red-300 text-xs mt-2">{error}</p>}
        {done && <p className="text-emerald-300 text-sm mt-2">{isRTL ? 'تم إرسال البلاغ بنجاح!' : 'Report submitted successfully!'}</p>}

        <div className="flex flex-col gap-3 mt-6">
          <button
            onClick={handleSubmit}
            disabled={submitting || done}
            className="w-full rounded-full py-2.5 text-sm font-semibold text-white bg-[#c0564b] hover:bg-[#a8453c] transition disabled:opacity-60"
          >
            {submitting ? (isRTL ? 'جاري الإرسال...' : 'Submitting...') : (isRTL ? 'إرسال' : 'Submit')}
          </button>
          <button
            onClick={onClose}
            className="w-full rounded-full py-2.5 text-sm font-semibold text-white/80 bg-white/10 hover:bg-white/15 transition"
          >
            {isRTL ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

function IssueCard({ issue, isRTL }) {
  const rawStatus = issue.issueStatus ?? issue.status;
  const meta = STATUS_META[normalizeStatus(rawStatus)] || {
    en: rawStatus || 'Unknown', ar: rawStatus || 'غير معروف',
    cls: 'bg-white/10 text-white/60 border-white/20',
  };
  const image = buildImageUrl(issue.placeImageUrl) || DEFAULT_PLACE_IMAGE;
  const placeName = isRTL
    ? (issue.placeNameAr || issue.placeNameEn)
    : (issue.placeNameEn || issue.placeNameAr);

  const formatDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(isRTL ? 'ar-EG' : 'en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  };

  return (
    <div className="flex gap-4 p-3 rounded-3xl bg-gradient-to-b from-[#7a4a36]/55 to-[#3c5573]/55 backdrop-blur-md border border-white/15 shadow-lg">
      {/* Image */}
      <div className="w-48 min-h-[140px] rounded-2xl overflow-hidden shrink-0">
        <AuthImage
          src={image}
          alt={placeName || ''}
          fallbackSrc={DEFAULT_PLACE_IMAGE}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        {issue.issueNumber && (
          <h3 className="text-white font-bold text-base leading-tight">
            #{issue.issueNumber}
          </h3>
        )}
        {placeName && (
          <p className="flex items-center gap-1.5 text-white/80 text-sm">
            <i className="fa-solid fa-location-dot text-[#E0A88E] text-[12px]" />
            {placeName}
          </p>
        )}
        {(issue.issueDate || issue.placeAddress) && (
          <p className="flex items-center gap-1.5 text-white/70 text-xs">
            <i className="fa-regular fa-calendar text-white/55 text-[11px]" />
            {formatDate(issue.issueDate) || issue.placeAddress}
          </p>
        )}

        <span className={`mt-1 self-start rounded-lg px-4 py-1.5 text-xs font-semibold border ${meta.cls}`}>
          {isRTL ? meta.ar : meta.en}
        </span>
      </div>
    </div>
  );
}
