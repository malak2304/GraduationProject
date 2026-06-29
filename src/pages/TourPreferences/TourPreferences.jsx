import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders } from '../../utils/placeApi';
import editprofile_bg from '../../assets/editprofile.jpg';

/* Fallback catalog (matches the Home page) used if /categories fails. */
const FALLBACK_CATALOG = [
  { id: 1, nameEn: 'Historical & Archaeological', nameAr: 'تاريخي وأثري' },
  { id: 2, nameEn: 'Religious', nameAr: 'ديني' },
  { id: 3, nameEn: 'Entertainment', nameAr: 'ترفيهي' },
  { id: 4, nameEn: 'Nature', nameAr: 'طبيعي' },
];

const normalize = (s) => (s || '').trim().toLowerCase();

/* Build a usable icon URL out of the iconUrl field. */
const buildIconUrl = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http')) return trimmed;
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

const getEn = (o) => o?.nameEn || o?.name || o?.titleEn || '';
const getAr = (o) => o?.nameAr || o?.titleAr || o?.name || '';
const getIcon = (o) => buildIconUrl(o?.iconUrl || o?.icon || o?.imageUrl || o?.image);

/* Does a category match a preference returned by the API (by EN/AR name)? */
const sameCategory = (cat, pref) =>
  (getEn(cat) && normalize(getEn(cat)) === normalize(getEn(pref))) ||
  (getAr(cat) && getAr(cat).trim() === getAr(pref).trim());

export default function TourPreferences() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');

  const [items, setItems] = useState([]);          // [{ id, nameEn, nameAr, iconUrl }] — full catalog
  const [selectedIds, setSelectedIds] = useState([]);
  const [initialSelected, setInitialSelected] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  /* ── Load the full category catalog + the user's selected preferences. ── */
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const headers = getApiHeaders(i18n.language, token);

      // The user's selected preferences (names + iconUrl, no id).
      let prefs = [];
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/users/preferences`, { headers });
        const data = res.data?.data || res.data || [];
        prefs = Array.isArray(data) ? data : [];
      } catch (err) {
        console.warn('Could not load preferences:', err.message);
      }

      // The full catalog of categories (id + names + icons).
      let catalog = [];
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/categories`, { headers });
        const data = res.data?.data || res.data || [];
        catalog = (Array.isArray(data) ? data : []).map((c, i) => ({
          id: c?.id ?? c?._id ?? c?.categoryId ?? i + 1,
          nameEn: getEn(c),
          nameAr: getAr(c),
          iconUrl: getIcon(c),
        }));
      } catch (err) {
        console.warn('Could not load categories:', err.message);
      }
      if (catalog.length === 0) catalog = FALLBACK_CATALOG.map((c) => ({ ...c, iconUrl: '' }));

      // Merge: prefer the catalog icon, fall back to the preference icon;
      // a category is selected when it appears in the user's preferences.
      const merged = catalog.map((cat) => {
        const matchedPref = prefs.find((p) => sameCategory(cat, p));
        return {
          ...cat,
          iconUrl: cat.iconUrl || (matchedPref ? getIcon(matchedPref) : ''),
          selected: Boolean(matchedPref),
        };
      });

      setItems(merged);
      const ids = merged.filter((m) => m.selected).map((m) => m.id);
      setSelectedIds(ids);
      setInitialSelected(ids);
      setIsLoading(false);
    };
    fetchData();
  }, [i18n.language]);

  const toggleSelection = (id) => {
    setSuccessMessage('');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError('');
    setSuccessMessage('');
    const token = localStorage.getItem('token');
    const headers = getApiHeaders(i18n.language, token);

    const toAdd = selectedIds.filter((id) => !initialSelected.includes(id));
    const toRemove = initialSelected.filter((id) => !selectedIds.includes(id));

    try {
      if (toAdd.length > 0) {
        await axios.post(`${API_BASE_URL}/api/v1/users/preferences`, toAdd, {
          headers: { ...headers, 'Content-Type': 'application/json' },
        });
      }
      // Remove de-selected categories one by one (keeps them as options).
      await Promise.all(
        toRemove.map((id) =>
          axios.delete(`${API_BASE_URL}/api/v1/users/preferences/${id}`, { headers })
        )
      );
      setInitialSelected(selectedIds);
      setSuccessMessage(isRTL ? 'تم حفظ تفضيلاتك بنجاح' : 'Your preferences were saved successfully');
    } catch (err) {
      console.error('Failed to save preferences:', err);
      setError(isRTL ? 'تعذر حفظ التفضيلات. حاول مرة أخرى.' : 'Could not save preferences. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges =
    selectedIds.length !== initialSelected.length ||
    selectedIds.some((id) => !initialSelected.includes(id));

  return (
    <div
      className={`min-h-screen relative overflow-hidden bg-black flex flex-col items-center ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Blurred Background */}
      <div className="absolute inset-0 w-full h-full z-0">
        <img
          src={editprofile_bg}
          alt="Background"
          className="w-full h-full object-cover blur-[2px] scale-110 opacity-50"
        />
      </div>

      <div className={`z-10 w-full max-w-3xl pt-10 pb-20 px-6 ${isRTL ? 'mr-[132px]' : 'ml-[132px]'}`}>
        {/* Header */}
        <div className="flex items-center gap-6 mb-12">
          <button
            onClick={() => navigate('/profile')}
            className="text-white text-3xl hover:scale-110 transition-transform"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
          </button>
          <h1 className="text-3xl font-medium text-white tracking-wide">
            {isRTL ? 'تفضيلات الجولة' : 'Tour Preferences'}
          </h1>
        </div>

        {/* Title + subtitle */}
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">
            {isRTL ? 'ماذا تحب أن تستكشف؟' : 'What do you love to explore?'}
          </h2>
          <p className="text-white/80">
            {isRTL ? 'أخبرنا بما يثير حماسك في مصر' : 'Tell us what excites you about Egypt'}
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center py-16">
            <i className="fa-solid fa-spinner animate-spin text-white text-4xl"></i>
          </div>
        ) : items.length === 0 ? (
          <p className="text-white/60 text-center py-10">
            {error || (isRTL ? 'لا توجد تفضيلات متاحة.' : 'No preferences available.')}
          </p>
        ) : (
          <>
            {/* Options */}
            <div className="w-full flex flex-col gap-4 mb-10">
              {items.map((pref) => {
                const isSelected = selectedIds.includes(pref.id);
                return (
                  <button
                    key={pref.id}
                    onClick={() => toggleSelection(pref.id)}
                    className={`w-full flex items-center gap-5 px-8 py-4 rounded-full border backdrop-blur-md transition-all duration-300 shadow-lg ${
                      isSelected
                        ? 'bg-white/20 border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                        : 'bg-gradient-to-b from-[#965C3F]/40 via-white/10 to-[#4B698B]/40 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {pref.iconUrl && (
                      <img
                        src={pref.iconUrl}
                        alt=""
                        className="w-7 h-7 object-contain flex-shrink-0"
                        onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }}
                      />
                    )}
                    <span className="text-lg font-medium text-white/90 flex-1 text-left rtl:text-right">
                      {isRTL ? pref.nameAr : pref.nameEn}
                    </span>
                    {/* Checkmark reflects whether it's in your preferences */}
                    <i
                      className={`fa-solid fa-check text-lg transition-opacity ${
                        isSelected ? 'text-white opacity-100' : 'opacity-0'
                      }`}
                    ></i>
                  </button>
                );
              })}
            </div>

            {error && <p className="text-red-400 text-center mb-4">{error}</p>}
            {successMessage && <p className="text-green-400 text-center mb-4">{successMessage}</p>}

            {/* Save */}
            <div className="flex justify-center">
              <button
                onClick={handleSave}
                disabled={isSaving || !hasChanges}
                className="w-full max-w-xs bg-gradient-to-r from-[#4B698B] to-[#2F5585] hover:scale-[1.02] active:scale-[0.98] text-white font-semibold rounded-full py-3.5 transition-all duration-300 shadow-[0_10px_30px_rgba(47,85,133,0.3)] border border-white/10 disabled:opacity-50 flex justify-center items-center gap-2"
              >
                {isSaving ? (
                  <>
                    <i className="fa-solid fa-spinner animate-spin"></i>
                    {isRTL ? 'جاري الحفظ...' : 'Saving...'}
                  </>
                ) : (
                  isRTL ? 'حفظ' : 'Save'
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
