import React, { useState } from 'react';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

/**
 * DeleteAccountModal Component
 * Modal for confirming account deletion.
 */
export default function DeleteAccountModal({ isOpen, onClose, userId }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!isOpen) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setError('');
    
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/v1/users/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        },
      });
      
      // Cleanup
      localStorage.removeItem('token');
      navigate('/login');
    } catch (err) {
      console.error('Delete account error:', err);
      setError(err.response?.data?.message || 'Failed to delete account. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center px-4 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      {/* Overlay with high blur */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-md"
        onClick={onClose}
      ></div>

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute -top-25 -left-24 w-12 h-12 rounded-full bg-gradient-to-b from-[#D87128]/50 via-white/10 to-[#9FC0EA]/50 backdrop-blur-xl flex items-center justify-center hover:scale-110 transition-all border border-white/20 shadow-2xl z-[110]"
        >
          <i className="fa-solid fa-xmark text-white text-2xl"></i>
        </button>

        <div className="overflow-hidden bg-gradient-to-b from-[#965C3F]/60 via-white/10 to-[#4B698B]/80 backdrop-blur-3xl border border-white/10 rounded-[12px] shadow-[20px_20px_30px_rgba(0,0,0,0.8)] transform transition-all duration-500 ease-out animate-in fade-in zoom-in-90 slide-in-from-bottom-10">

          <div className="pt-16 pb-12 px-12 flex flex-col items-center text-center">
            {error && (
              <div className="w-full bg-red-500/20 text-red-200 text-sm py-2 px-4 rounded-full mb-6 border border-red-500/50">
                {error}
              </div>
            )}
            <h2 className="text-4xl font-bold text-white mb-12 tracking-wide leading-tight px-4">
              {t('modals.deleteMessage')}
            </h2>

            <button
              onClick={onClose}
              disabled={isDeleting}
              className="w-80 h-16 bg-gradient-to-r from-[#965C3F]/40 via-white/10 to-[#4B698B]/80 hover:scale-[1.05] text-white font-semibold text-xl rounded-full transition-all duration-300 shadow-[0_15px_30px_rgba(0,0,0,0.3)] active:scale-95 mb-8 flex items-center justify-center border border-white/20 disabled:opacity-50"
            >
              {t('modals.cancel')}
            </button>

            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-[#152652] font-extrabold text-xl hover:text-white hover:scale-110 transition-all duration-300 disabled:opacity-50"
            >
              {isDeleting ? <i className="fa-solid fa-spinner animate-spin"></i> : t('modals.deleteTitle')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
