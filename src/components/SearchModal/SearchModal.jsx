import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { getApiHeaders, buildImageUrl, DEFAULT_PLACE_IMAGE } from '../../utils/placeApi';
import AuthImage from '../AuthImage/AuthImage';

const GOVERNORATES = [
  { en: 'Cairo',        ar: 'القاهرة'     },
  { en: 'Alexandria',   ar: 'الإسكندرية'  },
  { en: 'Giza',         ar: 'الجيزة'      },
  { en: 'Luxor',        ar: 'الأقصر'      },
  { en: 'Aswan',        ar: 'أسوان'       },
  { en: 'South Sinai',  ar: 'جنوب سيناء'  },
  { en: 'Matrouh',      ar: 'مطروح'       },
  { en: 'Red Sea',      ar: 'البحر الأحمر' },
  { en: 'Port Said',    ar: 'بورسعيد'     },
  { en: 'Suez',         ar: 'السويس'      },
  { en: 'Ismailia',     ar: 'الإسماعيلية' },
  { en: 'Sharqia',      ar: 'الشرقية'     },
  { en: 'Dakahlia',     ar: 'الدقهلية'    },
  { en: 'Beheira',      ar: 'البحيرة'     },
  { en: 'Damietta',     ar: 'دمياط'       },
  { en: 'Monufia',      ar: 'المنوفية'    },
  { en: 'Gharbia',      ar: 'الغربية'     },
  { en: 'Qalyubia',     ar: 'القليوبية'   },
  { en: 'Faiyum',       ar: 'الفيوم'      },
  { en: 'Minya',        ar: 'المنيا'      },
  { en: 'Asyut',        ar: 'أسيوط'       },
  { en: 'Sohag',        ar: 'سوهاج'       },
  { en: 'Qena',         ar: 'قنا'         },
];

export default function SearchModal({ onClose, isRTL, lang }) {
  const navigate = useNavigate();
  const inputRef  = useRef(null);

  const [query,   setQuery]   = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [recent,  setRecent]  = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);

  useEffect(() => { inputRef.current?.focus(); }, []);

  /* ── fetch recent searches from API ── */
  useEffect(() => {
    const fetchRecent = async () => {
      setRecentLoading(true);
      const token = localStorage.getItem('token');
      try {
        const res = await axios.get(`${API_BASE_URL}/api/v1/places/recent-searches`, {
          headers: getApiHeaders(lang, token),
        });
        const content = res.data?.data?.content || res.data?.content || [];
        setRecent(Array.isArray(content) ? content : []);
      } catch {
        setRecent([]);
      } finally {
        setRecentLoading(false);
      }
    };
    fetchRecent();
  }, [lang]);

  /* ── matched governorates when typing ── */
  const matchedGovs = query.trim()
    ? GOVERNORATES.filter((g) =>
        g.en.toLowerCase().includes(query.toLowerCase()) ||
        g.ar.includes(query)
      )
    : [];

  /* ── debounced typeahead ── */
  const fetchTypeahead = useCallback(async (q) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/places/typeahead`, {
        params:  { q },
        headers: getApiHeaders(lang, token),
      });
      const raw = res.data?.data?.content || res.data?.data || res.data?.content || [];
      setResults(Array.isArray(raw) ? raw : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    const t = setTimeout(() => fetchTypeahead(query), 300);
    return () => clearTimeout(t);
  }, [query, fetchTypeahead]);

  const handleSelectPlace = (item) => {
    const token = localStorage.getItem('token');
    if (token && item.id) {
      // Fire-and-forget save to recent searches
      axios.post(
        `${API_BASE_URL}/api/v1/users/recent-searches/${item.id}`,
        null,
        { headers: getApiHeaders(lang, token) }
      ).catch(() => {});
    }
    onClose();
    navigate(`/place/${item.id}`);
  };

  const handleSelectGov = (gov) => {
    onClose();
    navigate(`/governorate/${encodeURIComponent(gov.en)}`);
  };

  const handleClearRecent = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const prev = recent;
    setRecent([]);
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/users/recent-searches`, {
        headers: getApiHeaders(lang, token),
      });
    } catch {
      setRecent(prev);
    }
  };

  const isRecentMode = !query.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      <div
        className={`relative z-10 w-full max-w-md mx-4 rounded-3xl bg-white/15 backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden ${isRTL ? 'font-arabic' : ''}`}
        dir={isRTL ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Search input ── */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
          <i className="fa-solid fa-magnifying-glass text-white/50 text-lg" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isRTL ? 'ابحث عن مكان أو محافظة...' : 'Search place or governorate...'}
            className="flex-1 bg-transparent text-white placeholder-white/45 outline-none text-sm"
          />
          {loading
            ? <i className="fa-solid fa-spinner animate-spin text-white/40 text-sm" />
            : <button
                onClick={() => { onClose(); navigate('/explore'); }}
                className="text-white/40 hover:text-white transition"
                aria-label="explore-by-image"
              >
                <i className="fa-regular fa-camera text-lg" />
              </button>
          }
        </div>

        <div className="max-h-[60vh] overflow-y-auto scrollbar-hide">

          {/* ── Governorate matches (when typing) ── */}
          {matchedGovs.length > 0 && (
            <div className="px-5 pt-3 pb-2">
              <p className="text-white/50 text-xs uppercase tracking-wide mb-2">
                {isRTL ? 'محافظات' : 'Governorates'}
              </p>
              <div className="flex flex-wrap gap-2">
                {matchedGovs.map((gov) => (
                  <button
                    key={gov.en}
                    onClick={() => handleSelectGov(gov)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#965C3F]/20 border border-[#965C3F]/30 rounded-full text-white text-xs hover:bg-[#965C3F]/35 transition"
                  >
                    <i className="fa-solid fa-location-dot text-[#965C3F] text-[10px]" />
                    {isRTL ? gov.ar : gov.en}
                  </button>
                ))}
              </div>
              {results.length > 0 && <div className="mt-3 h-px bg-white/10" />}
            </div>
          )}

          {/* ── Typeahead results (when typing) ── */}
          {!isRecentMode && (
            <>
              {results.length === 0 && matchedGovs.length === 0 && !loading && (
                <p className="px-5 py-6 text-center text-white/35 text-sm">
                  {isRTL ? 'لا توجد نتائج.' : 'No results found.'}
                </p>
              )}
              {results.map((item, idx) => {
                const name  = isRTL ? (item.nameAr || item.nameEn) : (item.nameEn || item.name);
                const image = buildImageUrl(item.mainImageUrl) || DEFAULT_PLACE_IMAGE;
                return (
                  <button
                    key={item.id ?? idx}
                    onClick={() => handleSelectPlace(item)}
                    className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-white/10 transition border-b border-white/[0.06] last:border-0"
                  >
                    <span className="text-white text-sm font-medium truncate flex-1 text-start">{name}</span>
                    <div className="w-14 h-10 rounded-xl overflow-hidden ml-3 border border-white/15 flex-shrink-0">
                      <AuthImage src={image} alt={name} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
                    </div>
                  </button>
                );
              })}
            </>
          )}

          {/* ── Default state: Recently Searched + Browse governorates ── */}
          {isRecentMode && (
            <>
              {/* Recently searched */}
              <div className="flex justify-between items-center px-5 pt-3 pb-1">
                <span className="text-white/55 text-xs uppercase tracking-wide">
                  {isRTL ? 'البحث الأخير' : 'Recently Searched'}
                </span>
                {recent.length > 0 && (
                  <button onClick={handleClearRecent}
                    className="text-white/40 hover:text-white text-xs transition">
                    {isRTL ? 'مسح الكل' : 'Clear All'}
                  </button>
                )}
              </div>

              {recentLoading ? (
                <div className="px-5 py-4 flex justify-center">
                  <i className="fa-solid fa-spinner animate-spin text-white/30 text-sm" />
                </div>
              ) : recent.length === 0 ? (
                <p className="px-5 py-4 text-white/30 text-sm text-center">
                  {isRTL ? 'لا يوجد بحث سابق.' : 'No recent searches.'}
                </p>
              ) : (
                recent.map((item, idx) => {
                  const name  = isRTL ? (item.nameAr || item.nameEn) : (item.nameEn || item.nameAr);
                  const image = buildImageUrl(item.mainImageUrl) || DEFAULT_PLACE_IMAGE;
                  return (
                    <button
                      key={item.id ?? idx}
                      onClick={() => handleSelectPlace(item)}
                      className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-white/10 transition border-b border-white/[0.06] last:border-0"
                    >
                      <span className="text-white text-sm font-medium truncate flex-1 text-start">{name}</span>
                      <div className="w-14 h-10 rounded-xl overflow-hidden ml-3 border border-white/15 flex-shrink-0">
                        <AuthImage src={image} alt={name} fallbackSrc={DEFAULT_PLACE_IMAGE} className="w-full h-full object-cover" />
                      </div>
                    </button>
                  );
                })
              )}

              {/* Browse by governorate */}
              <div className="px-5 pt-4 pb-4 border-t border-white/10 mt-1">
                <p className="text-white/55 text-xs uppercase tracking-wide mb-3">
                  {isRTL ? 'تصفح بالمحافظة' : 'Browse by Governorate'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {GOVERNORATES.map((gov) => (
                    <button
                      key={gov.en}
                      onClick={() => handleSelectGov(gov)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-white/75 text-xs hover:bg-white/10 hover:border-[#965C3F]/40 transition"
                    >
                      <i className="fa-solid fa-location-dot text-[#965C3F] text-[10px]" />
                      {isRTL ? gov.ar : gov.en}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
