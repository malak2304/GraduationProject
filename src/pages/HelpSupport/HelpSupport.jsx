import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bgImage from '../../assets/editprofile.jpg';

export default function HelpSupport() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const [activeModal, setActiveModal] = useState(null);

  const sections = [
    { id: 'terms', title: t('helpSupport.terms'), icon: 'fa-regular fa-file-lines' },
    { id: 'privacy', title: t('helpSupport.privacy'), icon: 'fa-solid fa-shield-halved' },
    { id: 'about', title: t('helpSupport.about'), icon: 'fa-solid fa-circle-info' },
  ];

  const renderModalContent = () => {
    if (!activeModal) return null;

    const contentKey = `${activeModal}Content`;
    const content = t(`helpSupport.${contentKey}`, { returnObjects: true });

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
        <div className="relative w-full max-w-2xl bg-gradient-to-b from-[#965C3F]/40 via-white/10 to-[#4B698B]/40 backdrop-blur-xl border border-white/20 rounded-[30px] p-8 shadow-2xl animate-in zoom-in-95 duration-300 max-h-[80vh] overflow-y-auto no-scrollbar">
          {/* Close Button */}
          <button 
            onClick={() => setActiveModal(null)}
            className="absolute top-6 left-6 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors border border-white/10 z-10"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>

          <div className="mt-10">
            <h2 className="text-2xl font-bold text-[#5B7FD6] mb-2 text-center">{content.title}</h2>
            <p className="text-white/40 text-xs mb-8 text-center uppercase tracking-widest">{t('helpSupport.lastUpdated')}</p>

            <div className={`space-y-6 text-white/80 leading-relaxed ${isRTL ? 'text-right' : 'text-left'}`}>
              <div className="space-y-3">
                <h3 className="text-[#5B7FD6] font-semibold text-lg">{content.h1}</h3>
                <p>{content.p1}</p>
                {content.li1 && (
                  <ul className="list-disc list-inside space-y-2 ml-4">
                    <li>{content.li1}</li>
                    {content.li2 && <li>{content.li2}</li>}
                  </ul>
                )}
              </div>

              {content.h2 && (
                <div className="space-y-3">
                  <h3 className="text-[#5B7FD6] font-semibold text-lg">{content.h2}</h3>
                  <p>{content.p2}</p>
                  {content.li3 && (
                    <ul className="list-disc list-inside space-y-2 ml-4">
                      <li>{content.li1}</li>
                      <li>{content.li2}</li>
                      <li>{content.li3}</li>
                      {content.li4 && <li>{content.li4}</li>}
                    </ul>
                  )}
                </div>
              )}

              {content.h3 && (
                <div className="space-y-3">
                  <h3 className="text-[#5B7FD6] font-semibold text-lg">{content.h3}</h3>
                  <p>{content.p3}</p>
                </div>
              )}

              {content.h4 && (
                <div className="space-y-3">
                  <h3 className="text-[#5B7FD6] font-semibold text-lg">{content.h4}</h3>
                  <p>{content.p4}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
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
            {t('helpSupport.title')}
          </h1>
        </div>

        {/* Balanced Centered Content */}
        <div className="flex flex-col items-center w-full mt-20">
          <div className="w-full max-w-2xl flex flex-col gap-6">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveModal(section.id)}
                className="w-full group flex items-center justify-between py-4 px-8 rounded-full backdrop-blur-md transition-all duration-300 border bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border-[#4B698B]/50 hover:bg-white/10 active:scale-[0.98]"
              >
                <div className="flex items-center gap-5">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/60 group-hover:text-white group-hover:bg-white/10 transition-all">
                    <i className={`${section.icon} text-lg`}></i>
                  </div>
                  <span className="text-xl font-medium text-white/90 group-hover:text-white transition-colors">
                    {section.title}
                  </span>
                </div>
                
                <i className={`fa-solid ${isRTL ? 'fa-chevron-left' : 'fa-chevron-right'} text-white/30 group-hover:text-white/60 transition-colors`}></i>
              </button>
            ))}
          </div>
        </div>

        {/* Modal Overlay */}
        {renderModalContent()}
      </div>
    </div>
  );
}
