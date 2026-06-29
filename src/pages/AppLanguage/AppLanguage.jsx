import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/editprofile.jpg';

export default function AppLanguage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const isRTL = i18n.language === 'ar';
  
  // Exact code match for selection logic
  const [selectedLanguage, setSelectedLanguage] = useState(i18n.language || 'en');

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  const languages = [
    { code: 'en', label: t('settings.englishUS', 'English(US)'), flagUrl: 'https://flagcdn.com/w40/us.png' },
    { code: 'en-GB', label: t('settings.englishUK', 'English(UK)'), flagUrl: 'https://flagcdn.com/w40/gb.png' },
    { code: 'ar', label: t('settings.arabic', 'Arabic'), flagUrl: 'https://flagcdn.com/w40/eg.png' },
  ];

  const handleLanguageChange = async (langCode) => {
    setSelectedLanguage(langCode);
    i18n.changeLanguage(langCode);

    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const apiLang = langCode.startsWith('ar') ? 'AR' : 'EN';
      
      await axios.patch(`${API_BASE_URL}/api/v1/users/preferred-language`, {
        preferredLanguage: apiLang,
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        }
      });
      localStorage.setItem('lang', apiLang);
    } catch (error) {
      console.error("Error updating preferred language:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`min-h-screen relative overflow-hidden bg-black flex flex-col items-center ${isRTL ? 'font-arabic' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Background Image */}
      <div className="absolute inset-0 w-full h-full z-0">
        <img 
          src={bgImage} 
          alt="Background" 
          className="w-full h-full object-cover opacity-40 blur-[2px] scale-105"
        />
        <div className="absolute inset-0 bg-black/30"></div>
      </div>

      <div className={`z-10 w-full max-w-4xl pt-10 pb-20 px-6 ${isRTL ? 'mr-[132px]' : 'ml-[132px]'} flex flex-col`}>
        {/* Header - Matched with Edit Profile */}
        <div className="flex items-center gap-6 mb-12">
          <button 
            onClick={() => navigate(-1)}
            className="text-white text-3xl hover:scale-110 transition-transform"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
          </button>
          <h1 className="text-3xl font-medium text-white tracking-wide">
            {t('settings.appLanguage', 'App Language')}
          </h1>
        </div>

        {/* Vertical Spacer to match Profile Picture height in Edit Profile */}
        <div className="w-full mb-16 h-32 invisible flex items-center justify-center">
          {/* This empty space matches the profile picture section height */}
        </div>

        {/* Balanced Centered Content - Precisely matched with Edit Profile */}
        <div className="flex flex-col items-center w-full">
          <div className="w-full max-w-2xl flex flex-col gap-7">
            {languages.map((lang) => {
              const isSelected = selectedLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  onClick={() => handleLanguageChange(lang.code)}
                  disabled={isLoading && isSelected}
                  className={`w-full flex items-center justify-between py-4 px-8 rounded-full backdrop-blur-md transition-all duration-300 border ${
                    isSelected 
                    ? 'bg-gradient-to-b from-[#965C3F]/30 via-white/15 to-[#4B698B]/30 border-white/40 shadow-xl scale-[1.01]' 
                    : 'bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border-[#4B698B]/50 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-5">
                    <img 
                      src={lang.flagUrl} 
                      alt={`${lang.label} flag`} 
                      className="w-7 h-auto rounded-[1px] shadow-sm"
                    />
                    <span className={`text-xl font-medium tracking-wide transition-colors ${isSelected ? 'text-white' : 'text-white/80'}`}>
                      {lang.label}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-center">
                    {isSelected ? (
                      <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-md">
                        {isLoading ? (
                          <i className="fa-solid fa-spinner animate-spin text-[#4B698B] text-sm"></i>
                        ) : (
                          <i className="fa-solid fa-check text-[#4B698B] text-sm"></i>
                        )}
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full border-2 border-[#4B698B]/20"></div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer Info balanced at the bottom */}
          <p className="mt-20 text-white/20 text-[10px] uppercase tracking-[0.2em] max-w-sm text-center">
            {isRTL 
              ? "سيتم تطبيق التغييرات فوراً" 
              : "Language changes applied immediately"}
          </p>
        </div>
      </div>
    </div>
  );
}
