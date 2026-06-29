import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.png';
import bgImg from '../../assets/signuplogin_bg.jpeg';
import LanguageToggle from '../../components/LanguageToggle/LanguageToggle';

export default function SignUpRoleSelection() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');

  return (
    <div
      className={`min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden bg-black ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <LanguageToggle />

      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img
          src={bgImg}
          alt="Background"
          className="w-full h-full object-cover blur-sm scale-110 opacity-70"
        />
        <div className="absolute inset-0 bg-black/40"></div>
      </div>

      <div className="z-10 flex flex-col items-center w-full px-6">
        {/* Logo */}
        <div className="mb-2">
            <img src={logo} alt="Sawah Logo" className="h-48 object-contain" />
        </div>
        
        {/* Title */}
        <h1 className="text-2xl md:text-3xl font-medium text-white mb-16 tracking-wider">{t('signupRole.welcome')}</h1>

        {/* Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
          {/* Service Provider Card */}
          <div 
            className="flex items-center justify-center gap-5 w-full h-[250px] bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-md border border-white/20 rounded-2xl p-8 cursor-pointer transition-all duration-300 hover:bg-white/20 hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] group"
            onClick={() => {
              localStorage.setItem('providerService', 'PENDING');
              navigate('/signup');
            }}
          >
            <i className="fa-solid fa-user-gear text-5xl text-white group-hover:scale-110 transition-transform duration-300"></i>
            <span className="text-white text-xl md:text-2xl font-semibold leading-snug">{t('signupRole.asProvider')}</span>
          </div>

          {/* Visitor Card */}
          <div 
            className="flex items-center justify-center gap-5 w-full h-[250px] bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-md border border-white/20 rounded-2xl p-8 cursor-pointer transition-all duration-300 hover:bg-white/20 hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] group"
            onClick={() => {
              localStorage.removeItem('providerService');
              navigate('/signup');
            }}
          >
            <i className="fa-solid fa-users text-5xl text-white group-hover:scale-110 transition-transform duration-300"></i>
            <span className="text-white text-xl md:text-2xl font-semibold leading-snug">{t('signupRole.asTourist')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
