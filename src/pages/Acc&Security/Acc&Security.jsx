import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import editprofile_bg from '../../assets/editprofile.jpg';
import DeleteAccountModal from '../../components/Modals/DeleteAccountModal';

export default function AccSecurity() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userId, setUserId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/login');
          return;
        }
        
        const response = await axios.get(`${API_BASE_URL}/api/v1/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        });
        const userData = response.data.data || response.data;
        console.log('Account Security User Data:', userData); // Debug line
        
        let extractedId = userData.id || userData._id || userData.userId || userData.user_id;

        // Fallback: Try decoding JWT token for ID
        if (!extractedId) {
          try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
              return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            const decodedToken = JSON.parse(jsonPayload);
            console.log("Decoded Token:", decodedToken);
            extractedId = decodedToken.id || decodedToken.userId || decodedToken.user_id || decodedToken.sub;
          } catch (e) {
            console.warn("Failed to decode token", e);
          }
        }
        
        // Ensure the ID is a number if we actually found one
        if (extractedId && !isNaN(extractedId)) {
          setUserId(extractedId);
        } else {
          console.warn("Could not find a valid numeric ID for the user.");
        }
      } catch (err) {
        console.error('Error fetching user for ID:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchUser();
  }, [navigate]);

  const menuItems = [
    { icon: 'fa-solid fa-unlock-keyhole', label: t('accSecurity.changePassword'), action: () => navigate('/change-password') },
    { icon: 'fa-regular fa-trash-can', label: t('accSecurity.deleteAccount'), action: () => setShowDeleteModal(true) },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <i className="fa-solid fa-spinner animate-spin text-white text-4xl"></i>
      </div>
    );
  }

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

      <div className={`z-10 w-full max-w-4xl pt-10 pb-20 px-6 ${isRTL ? 'mr-[132px]' : 'ml-[132px]'}`}>
        {/* Header */}
        <div className="flex items-center gap-6 mb-16">
          <button
            onClick={() => navigate('/profile')}
            className="text-white text-3xl hover:scale-110 transition-transform"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
          </button>
          <h1 className="text-3xl font-medium text-white tracking-wide">{t('accSecurity.title')}</h1>
        </div>

        {/* Menu Items */}
        <div className="w-full flex flex-col gap-5">
          {menuItems.map((item, index) => (
            <button
              key={index}
              onClick={item.action}
              className="w-full bg-gradient-to-b from-[#965C3F]/50 via-white/10 to-[#4B698B]/50 backdrop-blur-md border border-white/10 rounded-full py-5 px-10 flex items-center justify-between transition-all duration-300 shadow-lg hover:bg-white/10"
            >
              <div className="flex items-center gap-6">
                <i className={`${item.icon} text-white/90 text-xl`}></i>
                <span className="text-xl font-medium text-white/90">
                  {item.label}
                </span>
              </div>
              <i className={`fa-solid ${isRTL ? 'fa-chevron-left' : 'fa-chevron-right'} text-white/40 text-lg`}></i>
            </button>
          ))}
        </div>
      </div>

      <DeleteAccountModal 
        isOpen={showDeleteModal} 
        onClose={() => setShowDeleteModal(false)}
        userId={userId}
      />
    </div>
  );
}
