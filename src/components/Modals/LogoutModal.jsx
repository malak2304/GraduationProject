import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * LogoutModal Component
 * A premium glassmorphism modal for logout confirmation.
 */
export default function LogoutModal({ isOpen, onClose, onConfirm }) {
  const { t } = useTranslation();
  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center px-4 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      {/* Overlay with high blur */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-md"
        onClick={onClose}
      ></div>

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-2xl">
        {/* Close Button - Positioned relative to modal top-left */}
        <button
          onClick={onClose}
          className="absolute -top-25 -left-24  w-12 h-12 rounded-full bg-gradient-to-b from-[#D87128]/50 via-white/10 to-[#9FC0EA]/50 backdrop-blur-xl flex items-center justify-center hover:scale-110 transition-all border border-white/20 shadow-2xl z-[110]"
        >
          <i className="fa-solid fa-xmark text-white text-2xl"></i>
        </button>

        <div className="overflow-hidden bg-gradient-to-b from-[#965C3F]/60 via-white/10 to-[#4B698B]/80 backdrop-blur-3xl border border-white/10 rounded-[12px] shadow-[20px_20px_30px_rgba(0,0,0,0.8)] transform transition-all duration-500 ease-out animate-in fade-in zoom-in-90 slide-in-from-bottom-10">

          <div className="pt-16 pb-12 px-12 flex flex-col items-center text-center">
            <h2 className="text-4xl font-bold text-white mb-12 tracking-wide leading-tight px-4">
              {t('modals.logoutMessage')}
            </h2>

            <button
              onClick={onClose}
              className="w-80 h-16 bg-gradient-to-r from-[#965C3F]/40 via-white/10 to-[#4B698B]/80 hover:scale-[1.05] text-white font-semibold text-xl rounded-full transition-all duration-300 shadow-[0_15px_30px_rgba(0,0,0,0.3)] active:scale-95 mb-8 flex items-center justify-center border border-white/20"
            >
              {t('modals.cancel')}
            </button>

            <button
              onClick={onConfirm}
              className="text-[#152652] font-extrabold text-xl hover:text-white hover:scale-110 transition-all duration-300"
            >
              {t('modals.logoutTitle')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
