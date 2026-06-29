import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/signuplogin_bg.jpeg';
import { buildImageUrl } from '../../utils/placeApi';
import AuthImage from '../../components/AuthImage/AuthImage';
import { getProviderProfile, getLanguages, updateProviderProfile, getVehicle, getLangs, detectService } from './providerApi';

const INPUT = 'w-full bg-white/5 border border-white/15 rounded-full px-4 py-2.5 text-white text-sm placeholder-white/40 outline-none focus:border-white/40 transition';
const LABEL = 'text-white/85 text-sm mb-1.5 block';
const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'FLUENT'];

/* Country dial codes for the phone field (emoji flags — no external library). */
const COUNTRIES = [
  { code: 'EG', flag: '🇪🇬', dial: '+20' },
  { code: 'SA', flag: '🇸🇦', dial: '+966' },
  { code: 'AE', flag: '🇦🇪', dial: '+971' },
  { code: 'US', flag: '🇺🇸', dial: '+1' },
  { code: 'GB', flag: '🇬🇧', dial: '+44' },
  { code: 'ES', flag: '🇪🇸', dial: '+34' },
  { code: 'FR', flag: '🇫🇷', dial: '+33' },
  { code: 'DE', flag: '🇩🇪', dial: '+49' },
  { code: 'IT', flag: '🇮🇹', dial: '+39' },
  { code: 'TR', flag: '🇹🇷', dial: '+90' },
  { code: 'RU', flag: '🇷🇺', dial: '+7' },
  { code: 'CN', flag: '🇨🇳', dial: '+86' },
  { code: 'IN', flag: '🇮🇳', dial: '+91' },
];
const DEFAULT_DIAL = '+20';

/** Split a stored phone ("+34 600..." or "0100...") into [dialCode, localPart]. */
const splitPhone = (raw) => {
  const v = (raw || '').trim();
  if (v.startsWith('+')) {
    const match = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => v.startsWith(c.dial));
    if (match) return [match.dial, v.slice(match.dial.length).trim()];
  }
  return [DEFAULT_DIAL, v];
};

const EMPTY_FORM = {
  firstName: '', lastName: '', phoneNumber: '', dialCode: DEFAULT_DIAL, email: '', country: '', gender: 'FEMALE',
  bio: '', experienceYears: '', ratePerHour: '', ratePerDay: '', vehicleType: 'SEDAN', vehicleModel: '',
};

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

export default function ProviderEditProfile() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const lang = i18n.language;
  const fileRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [languagesList, setLanguagesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedLangs, setSelectedLangs] = useState([]); // [{ id, code, nameEn, nameAr, level }]
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    // providers/me returns everything the form needs — no users/me call.
    Promise.all([
      getProviderProfile(lang).catch((e) => { console.warn('Provider profile error:', e.message); return null; }),
      getLanguages(lang).catch((e) => { console.warn('Languages error:', e.message); return []; }),
    ]).then(([p, langs]) => {
      setLanguagesList(langs);
      if (p) {
        setProfile(p);
        // Split a legacy fullName only if firstName/lastName aren't provided.
        const parts = (p.fullName || '').trim().split(' ');
        const vehicle = getVehicle(p);
        const [dialCode, localPhone] = splitPhone(p.phoneNumber || '');
        setForm({
          firstName: p.firstName || parts[0] || '',
          lastName: p.lastName || parts.slice(1).join(' '),
          dialCode,
          phoneNumber: localPhone,
          email: p.email || '',
          country: p.country || '',
          gender: (p.gender || 'FEMALE').toUpperCase(),
          bio: p.bio || '',
          experienceYears: p.experienceYears ?? '',
          ratePerHour: p.ratePerHour ?? '',
          ratePerDay: p.ratePerDay ?? '',
          vehicleType: vehicle?.vehicleType || 'SEDAN',
          vehicleModel: vehicle?.vehicleModel || '',
        });
        // Resolve the provider's languages against the full list. Match by code
        // or name only — never by `id`, since the provider-language record id is
        // unrelated to the language id and would mis-match (e.g. → English/Arabic).
        const initial = getLangs(p).map((pl) => {
          const code = pl.languageCode || pl.code || '';
          const match = langs.find((l) =>
            (code && (l.code || '').toUpperCase() === code.toUpperCase())
            || (pl.nameEn && l.nameEn === pl.nameEn)
            || (pl.nameAr && l.nameAr === pl.nameAr));
          return {
            id: match?.id ?? pl.languageId ?? pl.id,
            code: match?.code || code,
            nameEn: match?.nameEn || pl.nameEn,
            nameAr: match?.nameAr || pl.nameAr,
            level: pl.proficiencyLevel || pl.level || '',
          };
        });
        setSelectedLangs(initial);
      }
    }).finally(() => setLoading(false));
  }, [lang]);

  // Resolve the provider's service from the server profile first (the source of
  // truth). localStorage is only a fallback while the profile is still loading,
  // since it can be stale when switching between provider accounts.
  const stored = (localStorage.getItem('providerService') || '').toUpperCase();
  const serviceType =
    detectService(profile)
    || (['GUIDE', 'DRIVER', 'TRANSLATOR'].includes(stored) ? stored : 'GUIDE');
  const isDriver = serviceType === 'DRIVER';
  const isTranslator = serviceType === 'TRANSLATOR';
  const driver = getVehicle(profile);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const avatar = preview || buildImageUrl(profile?.providerImgUrl);

  const onPickFile = (e) => {
    const file = e.target.files?.[0];
    if (file) { setPhoto(file); setPreview(URL.createObjectURL(file)); }
    setShowPhotoModal(false);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const dto = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber ? `${form.dialCode} ${form.phoneNumber}`.trim() : '',
        country: form.country,
        gender: form.gender,
        bio: form.bio,
        experienceYears: form.experienceYears === '' ? null : Number(form.experienceYears),
      };
      if (isDriver) {
        // Driver: paid per day, has a vehicle, no languages.
        dto.ratePerDay = form.ratePerDay === '' ? null : Number(form.ratePerDay);
        dto.vehicleDetails = { id: driver?.id, vehicleType: form.vehicleType, vehicleModel: form.vehicleModel };
      } else if (isTranslator) {
        // Translator: paid per hour, has languages with proficiency levels.
        dto.ratePerHour = form.ratePerHour === '' ? null : Number(form.ratePerHour);
        dto.languages = selectedLangs
          .filter((l) => l.level)
          .map((l) => ({ id: l.id, languageCode: l.code, proficiencyLevel: l.level }));
      } else {
        // Guide: paid per hour, no languages, no vehicle.
        dto.ratePerHour = form.ratePerHour === '' ? null : Number(form.ratePerHour);
      }
      await updateProviderProfile(lang, dto, photo);
      navigate('/provider/profile');
    } catch (err) {
      // Show a friendly message; keep the raw server reason in the console.
      console.warn('Update provider error:', err.response?.status, err.response?.data || err.message);
      setError(isRTL ? 'تعذّر حفظ التغييرات حالياً. حاول لاحقاً.' : "Couldn't save changes right now. Please try again later.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`min-h-screen relative flex flex-col ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0 z-0">
        <img src={bgImage} alt="" className="w-full h-full object-cover opacity-45 scale-105 blur-[1px]" />
        <div className="absolute inset-0 bg-black/55" />
      </div>

      <div className={`relative z-10 ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} flex flex-col grow px-10 py-8`}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/20 transition"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`} />
          </button>
          <h1 className="text-2xl font-bold text-white">{t('providerEditProfile.title')}</h1>
        </div>

        {/* Avatar */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white/30 bg-white/10 flex items-center justify-center">
              <AuthImage
                src={avatar}
                alt="profile"
                className="w-full h-full object-cover"
                placeholder={<i className="fa-solid fa-user text-white text-4xl" />}
              />
            </div>
            <button
              onClick={() => setShowPhotoModal(true)}
              className="absolute bottom-0 end-0 w-8 h-8 rounded-full bg-[#4B698B] border-2 border-[#1d2740] flex items-center justify-center text-white hover:bg-[#2F5585] transition"
              aria-label="change photo"
            >
              <i className="fa-solid fa-camera text-xs" />
            </button>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickFile} />

        {loading ? (
          <div className="flex justify-center py-10">
            <i className="fa-solid fa-spinner animate-spin text-white/70 text-2xl" />
          </div>
        ) : (
        <div className="flex flex-col gap-4 max-w-2xl w-full mx-auto">
          {error && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-xl text-center">{error}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t('providerEditProfile.firstName')}>
              <input className={INPUT} value={form.firstName} onChange={set('firstName')} placeholder="First Name" />
            </Field>
            <Field label={t('providerEditProfile.lastName')}>
              <input className={INPUT} value={form.lastName} onChange={set('lastName')} placeholder="Last Name" />
            </Field>
          </div>

          <Field label={t('providerEditProfile.phoneNumber')}>
            <div className={`${INPUT} flex items-center px-0! py-0! overflow-hidden`} dir="ltr">
              <div className="relative shrink-0 self-stretch flex items-center border-e border-white/15">
                <select
                  value={form.dialCode}
                  onChange={set('dialCode')}
                  className="bg-transparent text-white text-sm ps-4 pe-7 py-2.5 outline-none appearance-none cursor-pointer [&>option]:bg-[#1d2740]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.dial}>{c.flag} {c.dial}</option>
                  ))}
                </select>
                <i className="fa-solid fa-chevron-down text-white/40 text-[10px] absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <input
                className="flex-1 min-w-0 bg-transparent text-white text-sm placeholder-white/40 outline-none px-4 py-2.5"
                value={form.phoneNumber}
                onChange={set('phoneNumber')}
                placeholder="000 000 000"
              />
            </div>
          </Field>

          <Field label={t('providerEditProfile.email')}>
            <input className={INPUT} type="email" value={form.email} onChange={set('email')} placeholder="emily.jones@gmail.com" />
          </Field>

          <Field label={t('providerEditProfile.country')}>
            <input className={INPUT} value={form.country} onChange={set('country')} placeholder="Location" />
          </Field>

          <Field label={t('providerEditProfile.gender')}>
            <select className={`${INPUT} appearance-none`} value={form.gender} onChange={set('gender')}>
              <option value="FEMALE" className="bg-[#1d2740]">{t('providerEditProfile.female')}</option>
              <option value="MALE" className="bg-[#1d2740]">{t('providerEditProfile.male')}</option>
            </select>
          </Field>

          <Field label={t('providerEditProfile.bio')}>
            <textarea rows={3} value={form.bio} onChange={set('bio')} placeholder="Note"
              className="w-full bg-white/5 border border-white/15 rounded-2xl px-4 py-2.5 text-white text-sm placeholder-white/40 outline-none focus:border-white/40 transition resize-none" />
          </Field>

          {/* Service-specific fields */}
          {isDriver ? (
            /* ── Driver: vehicle + rate per day ── */
            <>
              <Field label={t('providerEditProfile.vehicleType')}>
                <select className={`${INPUT} appearance-none`} value={form.vehicleType} onChange={set('vehicleType')}>
                  <option value="SEDAN" className="bg-[#1d2740]">{t('providerEditProfile.sedan')}</option>
                  <option value="SUV" className="bg-[#1d2740]">{t('providerEditProfile.suv')}</option>
                  <option value="VAN" className="bg-[#1d2740]">{t('providerEditProfile.van')}</option>
                  <option value="MICROBUS" className="bg-[#1d2740]">{t('providerEditProfile.microbus')}</option>
                </select>
              </Field>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label={t('providerEditProfile.experienceYear')}>
                  <input className={INPUT} value={form.experienceYears} onChange={set('experienceYears')} />
                </Field>
                <Field label={t('providerEditProfile.ratePerDay')}>
                  <input className={INPUT} value={form.ratePerDay} onChange={set('ratePerDay')} />
                </Field>
              </div>
              <Field label={t('providerEditProfile.vehicleModel')}>
                <input className={INPUT} value={form.vehicleModel} onChange={set('vehicleModel')} placeholder="Toyota Corolla" />
              </Field>
            </>
          ) : isTranslator ? (
            /* ── Translator: languages + rate per hour ── */
            <>
              <LanguagesPicker
                all={languagesList}
                selected={selectedLangs}
                setSelected={setSelectedLangs}
                isRTL={isRTL}
                t={t}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label={t('providerEditProfile.experienceYear')}>
                  <input className={INPUT} value={form.experienceYears} onChange={set('experienceYears')} />
                </Field>
                <Field label={t('providerEditProfile.ratePerHour')}>
                  <input className={INPUT} value={form.ratePerHour} onChange={set('ratePerHour')} />
                </Field>
              </div>
            </>
          ) : (
            /* ── Guide: rate per hour only (no languages, no vehicle) ── */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label={t('providerEditProfile.experienceYear')}>
                <input className={INPUT} value={form.experienceYears} onChange={set('experienceYears')} />
              </Field>
              <Field label={t('providerEditProfile.ratePerHour')}>
                <input className={INPUT} value={form.ratePerHour} onChange={set('ratePerHour')} />
              </Field>
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className="mt-2 rounded-full py-3 text-white font-semibold bg-gradient-to-r from-[#4B698B] to-[#2F5585] hover:scale-[1.01] transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? <i className="fa-solid fa-spinner animate-spin" /> : t('providerEditProfile.saveChanges')}
          </button>
        </div>
        )}
      </div>

      {/* Change photo modal */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowPhotoModal(false)} />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#965C3F]/60 via-white/10 to-[#4B698B]/70 backdrop-blur-2xl border border-white/15 p-6 shadow-2xl">
            <h3 className="text-white font-bold text-center text-lg mb-5">{t('providerEditProfile.changePhoto')}</h3>
            <div className="flex flex-col gap-3">
              <button onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl py-3 text-white text-sm bg-white/10 border border-white/15 hover:bg-white/20 transition">
                <i className="fa-solid fa-upload" /> {t('providerEditProfile.uploadPhoto')}
              </button>
              <button onClick={() => { setPhoto(null); setPreview(''); setShowPhotoModal(false); }}
                className="flex items-center justify-center gap-2 rounded-xl py-3 text-red-200 text-sm bg-red-500/10 border border-red-400/20 hover:bg-red-500/20 transition">
                <i className="fa-solid fa-trash" /> {t('providerEditProfile.deletePhoto')}
              </button>
              <button onClick={() => setShowPhotoModal(false)}
                className="rounded-full py-3 text-white text-sm font-semibold bg-gradient-to-r from-[#4B698B] to-[#2F5585] hover:scale-[1.01] transition mt-1">
                {t('providerEditProfile.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Translator/guide languages: pick a language from the dropdown to add it; the
 * proficiency-level row only shows for languages that were actually selected.
 */
function LanguagesPicker({ all, selected, setSelected, isRTL, t }) {
  const keyOf = (l) => l.nameEn || l.nameAr || '';
  const nameOf = (l) => (isRTL ? l.nameAr : l.nameEn) || l.nameEn || l.nameAr;
  const available = (all || []).filter((l) => !selected.some((s) => keyOf(s) === keyOf(l)));

  const add = (key) => {
    const l = (all || []).find((x) => keyOf(x) === key);
    if (l && !selected.some((s) => keyOf(s) === key)) {
      setSelected((prev) => [...prev, { id: l.id, code: l.code, nameEn: l.nameEn, nameAr: l.nameAr, level: '' }]);
    }
  };
  const remove = (key) => setSelected((prev) => prev.filter((s) => keyOf(s) !== key));
  const setLevel = (key, level) => setSelected((prev) => prev.map((s) => (keyOf(s) === key ? { ...s, level } : s)));

  return (
    <>
      <Field label={t('providerEditProfile.languagesTranslate')}>
        <select
          className={`${INPUT} appearance-none`}
          value=""
          onChange={(e) => { if (e.target.value) add(e.target.value); }}
        >
          <option value="" className="bg-[#1d2740]">{t('providerEditProfile.selectLanguages')}</option>
          {available.map((l) => (
            <option key={keyOf(l)} value={keyOf(l)} className="bg-[#1d2740]">{nameOf(l)}</option>
          ))}
        </select>
      </Field>

      {selected.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {selected.map((s) => {
            const key = keyOf(s);
            return (
              <div key={key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-2xl bg-white/5 border border-white/15">
                <span className="flex items-center gap-2 text-white/90 text-sm font-medium">
                  <button
                    type="button"
                    onClick={() => remove(key)}
                    className="w-5 h-5 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/70 hover:bg-red-500/30 transition"
                    aria-label="remove"
                  >
                    <i className="fa-solid fa-xmark text-[10px]" />
                  </button>
                  {nameOf(s)}
                </span>
                <div className="flex items-center gap-4 text-white/70 text-xs ms-7 sm:ms-0">
                  {LEVELS.map((level) => (
                    <label key={level} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name={`lvl-${key}`}
                        checked={s.level === level}
                        onChange={() => setLevel(key, level)}
                        className="accent-[#4B698B]"
                      />
                      {t(`providerEditProfile.${level.toLowerCase()}`)}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
