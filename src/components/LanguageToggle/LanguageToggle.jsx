import React from 'react';
import { useTranslation } from 'react-i18next';

/* Floating language switcher for the public / pre-login pages (login, signup,
   forgot-password, onboarding …) so visitors can flip between Arabic and English
   before they have an account. Sits in the top trailing corner — left in Arabic,
   right in English — to stay clear of the leading-side back buttons. */
export default function LanguageToggle({ className = '' }) {
  const { i18n } = useTranslation();
  const isAr = (i18n.language || '').toLowerCase().startsWith('ar');

  const toggle = () => {
    const next = isAr ? 'en' : 'ar';
    i18n.changeLanguage(next);
    document.documentElement.style.direction = next === 'ar' ? 'rtl' : '';
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
      className={`fixed top-4 z-[60] flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 text-white text-sm font-semibold hover:bg-white/20 active:scale-95 transition-all shadow-lg ${isAr ? 'left-4' : 'right-4'} ${className}`}
    >
      <i className="fa-solid fa-globe text-base" />
      {isAr ? 'English' : 'العربية'}
    </button>
  );
}
