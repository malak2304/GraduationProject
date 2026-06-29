import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import logo from '../../assets/logo.png';

const baseLang = (code) => (code || 'en').toLowerCase().split('-')[0];

/**
 * The recognition API sometimes returns the landmark info as a JSON string
 * wrapped in a ```json … ``` markdown fence (and occasionally with extra text
 * around it). Strip the fence, isolate the {…} block, and parse it. Falls back
 * to treating the whole text as a plain description.
 */
const parseLandmark = (raw) => {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return { description: String(raw ?? '') };

  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();

  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try { return JSON.parse(text.slice(start, end + 1)); } catch { /* ignore */ }
    }
  }
  return { description: raw };
};

// Returns true only when the value actually has displayable content.
// Filters out null/undefined, empty/whitespace strings, empty arrays, and
// objects whose every value is itself empty.
const has = (v) => {
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.some(has);
  if (typeof v === 'object') return Object.values(v).some(has);
  return true;
};

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-base font-bold mb-1.5 text-[#1a2645]">{title}</h3>
      <div className="text-sm text-white/85 leading-relaxed">{children}</div>
    </div>
  );
}

export default function Explore() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  // Local language state — drives ALL rendering so we don't depend on
  // react-i18next's subscription behavior. Initialized from i18n on mount
  // and kept in sync via the languageChanged event.
  const [currentLang, setCurrentLang] = useState(() => baseLang(i18n.language));
  const isRTL = currentLang === 'ar';

  useEffect(() => {
    const onLangChanged = (lng) => setCurrentLang(baseLang(lng));
    i18n.on('languageChanged', onLangChanged);
    // Sync once on mount in case it changed before subscription
    setCurrentLang(baseLang(i18n.language));
    return () => i18n.off('languageChanged', onLangChanged);
  }, [i18n]);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const lastFileRef = useRef(null);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  /* ── cleanup webcam stream on unmount ── */
  useEffect(() => {
    return () => stopCameraStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Attach the live stream once the <video> is actually in the DOM. Doing this
     in an effect (rather than a setTimeout) guarantees the element exists, which
     avoids the stream never binding and the preview staying black. */
  useEffect(() => {
    if (!isCameraOpen) return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});
  }, [isCameraOpen]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  /* ── send a Blob/File to the explore endpoint ── */
  const sendToExplore = async (fileOrBlob, filename = 'capture.jpg', langOverride) => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const formData = new FormData();
      const fileToSend =
        fileOrBlob instanceof File
          ? fileOrBlob
          : new File([fileOrBlob], filename, { type: fileOrBlob.type || 'image/jpeg' });
      formData.append('file', fileToSend);
      lastFileRef.current = fileToSend;

      const effectiveLang = baseLang(langOverride || i18n.language);
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `${API_BASE_URL}/api/v1/landmarks/explore`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Accept-Language': effectiveLang === 'ar' ? 'AR' : 'EN',
            'ngrok-skip-browser-warning': 'true',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      const raw = res.data?.data ?? res.data;
      const parsed = parseLandmark(raw);
      // Normalize EN (camelCase) and AR (snake_case) field names into one shape
      const normalized = {
        name: parsed.landmarkName || parsed.landmark_name || parsed.name,
        location: parsed.location,
        description: parsed.description || parsed.brief_description,
        history: parsed.historicalSignificance || parsed.history,
        significance: parsed.significance,
        keyFeatures: parsed.keyFeatures || parsed.key_features,
        dimensions: parsed.dimensions,
        interestingFacts: parsed.interestingFacts || parsed.interesting_facts,
        visitorInformation: parsed.visitorTips || parsed.visitorInformation || parsed.visiting_tips,
        mythology: parsed.mythology,
        culturalImpact: parsed.culturalImpact || parsed.additional_information,
      };
      setResult(normalized);
    } catch (err) {
      console.error('Explore API error:', err);
      setError(
        isRTL
          ? 'تعذّر التعرف على المعلم في هذه الصورة. حاولي بصورة أوضح.'
          : "Couldn't recognize a landmark in this image. Try a clearer photo."
      );
    } finally {
      setLoading(false);
    }
  };

  /* ── Upload Image flow ── */
  const handlePickFile = () => fileInputRef.current?.click();

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    sendToExplore(file, file.name);
  };

  /* ── Start Live Camera flow ── */
  const handleStartCamera = async () => {
    setError('');
    try {
      // Prefer the rear camera, but fall back to any available camera (most
      // laptops/desktops only have a front one, where an exact rear request can
      // fail or return an empty/black stream).
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      // The effect keyed on isCameraOpen attaches the stream to the <video>.
      setIsCameraOpen(true);
    } catch (err) {
      console.error('Camera error:', err);
      setError(
        isRTL
          ? 'تعذّر فتح الكاميرا. تأكدي من السماح بالوصول.'
          : 'Unable to access the camera. Please grant permission.'
      );
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      setPreviewUrl(URL.createObjectURL(blob));
      sendToExplore(blob, 'capture.jpg');
      handleCloseCamera();
    }, 'image/jpeg', 0.92);
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setIsCameraOpen(false);
  };

  return (
    <div
      className={`min-h-screen w-full flex flex-col relative overflow-hidden ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
      style={{
        background:
          'linear-gradient(180deg, #C9866A 0%, #B68A85 45%, #8A95A8 100%)',
      }}
    >
      {/* ── Top bar ── */}
      <div className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-white/15">
        <img src={logo} alt="Sawah" className="h-20 w-auto object-contain drop-shadow-lg" />

        <button
          onClick={() => navigate(-1)}
          className="text-white text-2xl hover:scale-110 transition"
          aria-label="close"
        >
          <i className="fa-solid fa-xmark" />
        </button>
      </div>

      {/* ── Main content ── */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 gap-10">
        {/* Polaroid frame with corner brackets */}
        <div className="relative w-full max-w-md aspect-[16/10] rounded-2xl bg-[#3a4456] shadow-2xl p-3">
          <div className="w-full h-full rounded-xl overflow-hidden bg-black/30 flex items-center justify-center">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-white/40">
                <i className="fa-regular fa-image text-5xl" />
                <span className="text-xs">
                  {isRTL ? 'لم يتم اختيار صورة بعد' : 'No image selected yet'}
                </span>
              </div>
            )}
          </div>
          {/* corner brackets */}
          <span className="absolute top-5 left-5 w-6 h-6 border-t-2 border-l-2 border-white rounded-tl-md" />
          <span className="absolute top-5 right-5 w-6 h-6 border-t-2 border-r-2 border-white rounded-tr-md" />
          <span className="absolute bottom-5 left-5 w-6 h-6 border-b-2 border-l-2 border-white rounded-bl-md" />
          <span className="absolute bottom-5 right-5 w-6 h-6 border-b-2 border-r-2 border-white rounded-br-md" />

          {loading && (
            <div className="absolute inset-3 flex items-center justify-center bg-black/55 rounded-xl">
              <i className="fa-solid fa-spinner animate-spin text-white text-3xl" />
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
          <button
            onClick={handleStartCamera}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-white font-medium hover:bg-white/25 transition disabled:opacity-50"
          >
            <i className="fa-solid fa-camera text-lg" />
            <span>{isRTL ? 'بدء الكاميرا' : 'Start Live Camera'}</span>
          </button>

          <button
            onClick={handlePickFile}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-white font-medium hover:bg-white/25 transition disabled:opacity-50"
          >
            <i className="fa-solid fa-cloud-arrow-up text-lg" />
            <span>{isRTL ? 'رفع صورة' : 'Upload Image'}</span>
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="w-full max-w-md text-center text-white bg-red-500/30 border border-red-300/40 rounded-xl px-5 py-3 text-sm">
            {error}
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* ── Result modal ── */}
      {result && !error && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          onClick={() => setResult(null)}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" />

          <div
            className={`relative z-10 w-full max-w-xl max-h-[90vh] rounded-3xl overflow-hidden border border-white/20 shadow-2xl text-white flex flex-col ${isRTL ? 'font-arabic' : ''}`}
            style={{ background: 'linear-gradient(180deg, rgba(150,92,63,0.55) 0%, rgba(75,105,139,0.55) 100%)', backdropFilter: 'blur(24px)' }}
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            {/* Close button */}
            <button
              onClick={() => setResult(null)}
              className="absolute top-4 start-4 z-20 w-10 h-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white hover:bg-white/30 transition"
              aria-label="close"
            >
              <i className="fa-solid fa-xmark text-lg" />
            </button>

            {/* Image header */}
            <div className="relative w-full h-72 bg-[#2a3344] overflow-hidden">
              {previewUrl && (
                <>
                  {/* Blurred fill so empty space looks intentional */}
                  <img
                    src={previewUrl}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-60"
                  />
                  {/* Actual image, fully visible, centered */}
                  <img
                    src={previewUrl}
                    alt="landmark"
                    className="relative w-full h-full object-contain"
                  />
                </>
              )}
            </div>

            {/* Content (scrollable) */}
            <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
              {/* Title + location */}
              {(has(result.name) || has(result.location)) && (
                <div>
                  {has(result.name) && (
                    <h2 className="text-2xl font-bold leading-tight text-[#1a2645]">
                      {result.name}
                    </h2>
                  )}
                  {has(result.location) && (
                    <p className="mt-1 flex items-center gap-1.5 text-white/75 text-sm">
                      <i className="fa-solid fa-location-dot text-[#E0A88E]" />
                      {result.location}
                    </p>
                  )}
                </div>
              )}

              {/* Sections */}
              {has(result.description) && (
                <Section title={isRTL ? 'نظرة عامة' : 'Overview'}>
                  {result.description}
                </Section>
              )}

              {has(result.history) && (
                <Section title={isRTL ? 'التاريخ' : 'History'}>
                  {result.history}
                </Section>
              )}

              {has(result.significance) && (
                <Section title={isRTL ? 'الأهمية' : 'Significance'}>
                  {result.significance}
                </Section>
              )}

              {has(result.keyFeatures) && (
                <Section title={isRTL ? 'أهم المميزات' : 'Key Features'}>
                  <ul className="space-y-1.5">
                    {result.keyFeatures.filter(has).map((f, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-[#E0A88E] mt-1">•</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {has(result.dimensions) && (
                <Section title={isRTL ? 'الأبعاد' : 'Dimensions'}>
                  <ul className="space-y-1">
                    {has(result.dimensions.length) && (
                      <li><span className="text-white/60">{isRTL ? 'الطول: ' : 'Length: '}</span>{result.dimensions.length}</li>
                    )}
                    {has(result.dimensions.height) && (
                      <li><span className="text-white/60">{isRTL ? 'الارتفاع: ' : 'Height: '}</span>{result.dimensions.height}</li>
                    )}
                    {has(result.dimensions.width) && (
                      <li><span className="text-white/60">{isRTL ? 'العرض: ' : 'Width: '}</span>{result.dimensions.width}</li>
                    )}
                  </ul>
                </Section>
              )}

              {has(result.interestingFacts) && (
                <Section title={isRTL ? 'حقائق مثيرة' : 'Interesting Facts'}>
                  {Array.isArray(result.interestingFacts) ? (
                    <ul className="space-y-1.5">
                      {result.interestingFacts.filter(has).map((f, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#E0A88E] mt-1">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{result.interestingFacts}</p>
                  )}
                </Section>
              )}

              {has(result.visitorInformation) && (
                <Section title={isRTL ? 'نصائح للزيارة' : 'Visitor Tips'}>
                  {Array.isArray(result.visitorInformation) ? (
                    <ul className="space-y-1.5">
                      {result.visitorInformation.filter(has).map((f, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#E0A88E] mt-1">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{result.visitorInformation}</p>
                  )}
                </Section>
              )}

              {has(result.mythology) && (
                <Section title={isRTL ? 'الأساطير' : 'Mythology'}>
                  {Array.isArray(result.mythology) ? (
                    <ul className="space-y-1.5">
                      {result.mythology.filter(has).map((f, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#E0A88E] mt-1">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{result.mythology}</p>
                  )}
                </Section>
              )}

              {has(result.culturalImpact) && (
                <Section title={isRTL ? 'معلومات إضافية' : 'Additional Information'}>
                  {result.culturalImpact}
                </Section>
              )}
            </div>

            {/* Footer (pinned, outside scroll) */}
            <div className="px-6 py-4 border-t border-white/10 flex justify-center shrink-0">
              <button
                onClick={() => setResult(null)}
                className="px-8 py-2.5 rounded-full bg-white/15 border border-white/25 text-white text-sm font-medium hover:bg-white/25 transition"
              >
                {isRTL ? 'إغلاق' : 'Read Less'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Camera overlay ── */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
            className="w-full max-w-2xl rounded-2xl border border-white/20 shadow-2xl bg-black"
          />
          <div className="mt-6 flex gap-4">
            <button
              onClick={handleCloseCamera}
              className="px-5 py-3 rounded-full bg-white/15 border border-white/25 text-white hover:bg-white/25 transition"
            >
              {isRTL ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              onClick={handleCapture}
              className="px-6 py-3 rounded-full bg-[#965C3F] hover:bg-[#b5714e] text-white font-medium transition flex items-center gap-2"
            >
              <i className="fa-solid fa-camera" />
              {isRTL ? 'التقاط' : 'Capture'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
