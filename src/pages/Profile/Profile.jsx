import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import editprofile_bg from '../../assets/editprofile.jpg';
import LogoutModal from '../../components/Modals/LogoutModal';
import AuthImage from '../../components/AuthImage/AuthImage';

export default function Profile() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
  const [userData, setUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [serverError, setServerError] = useState('');

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem('token');
        console.log('Profile component mounted. Token:', token ? 'Exists' : 'Missing');
        
        // TODO: Uncomment before production
        // if (!token) {
        //   console.log('Navigator: No token found, redirecting to login');
        //   navigate('/login');
        //   return;
        // }

        console.log('Fetching user data from:', `${API_BASE_URL}/api/v1/users/me`);
        const response = await axios.get(`${API_BASE_URL}/api/v1/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        });
        console.log('Profile API response received:', response.data);
        const user = response.data.data || response.data;
        
        // Robust image mapping
        const rawImage = user.profilePictureUrl || user.image || user.imageUrl || user.profileImage || user.photo;
        let finalImageUrl = rawImage;
        if (rawImage && !rawImage.startsWith('http')) {
            finalImageUrl = `${API_BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
        }
        
        setUserData({
            ...user,
            displayImage: finalImageUrl
        });
      } catch (error) {
        console.error('Error fetching user data:', error);
        setServerError(error.response?.data?.message || 'Could not load profile. Please try again.');
        // TODO: Uncomment before production
        // if (error.response?.status === 401) {
        //   navigate('/login');
        // }
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [navigate]);

  const menuItems = [
    { icon: 'fa-regular fa-pen-to-square', label: t('profile.editProfile'), path: '/edit-profile' },
    { icon: 'fa-solid fa-wand-magic-sparkles', label: t('profile.tourPreferences'), path: '/tour-preferences' },
    { icon: 'fa-regular fa-clock', label: t('profile.history'), path: '/history' },
    { icon: 'fa-solid fa-clipboard-list', label: t('profile.requests'), path: '/requests' },
    { icon: 'fa-solid fa-circle-exclamation', label: t('profile.issues'), path: '/issues' },
    { icon: 'fa-solid fa-globe', label: t('profile.appLanguage'), path: '/app-language' },
    { icon: 'fa-solid fa-lock', label: t('profile.accountSecurity'), path: '/account-security' },
    { icon: 'fa-regular fa-circle-question', label: t('profile.helpSupport'), path: '/help-support' },
    { icon: 'fa-solid fa-arrow-right-from-bracket', label: t('profile.logout'), path: '/login', isLogout: true },
  ];

  const handleLogoutClick = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <i className="fa-solid fa-spinner animate-spin text-white text-4xl"></i>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen relative overflow-hidden bg-black flex flex-col ${isRTL ? 'font-arabic' : ''}`}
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

      <div className={`z-10 flex-grow flex flex-col items-center pt-20 pb-10 px-4 ${isRTL ? 'mr-[132px]' : 'ml-[132px]'}`}>
        {serverError && (
          <div className="w-full max-w-2xl bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-3 px-6 rounded-full text-center mb-8">
            {serverError}
          </div>
        )}
        {/* Profile Image & Name */}
        <div className="flex flex-col items-center mb-12">
          <div className="w-40 h-40 rounded-full overflow-hidden border-4 border-white/20 mb-4 shadow-2xl bg-white/10 flex items-center justify-center">
            <AuthImage
              src={userData?.displayImage}
              alt="Profile"
              className="w-full h-full object-cover"
              placeholder={<i className="fa-solid fa-user text-6xl text-white/30"></i>}
            />
          </div>
          <h2 className="text-3xl font-semibold text-white tracking-wide">
            {userData ? (
              userData.name || 
              userData.fullName || 
              userData.full_name || 
              `${userData.firstName || userData.first_name || ''} ${userData.lastName || userData.last_name || ''}`.trim() || 
              t('profile.guestUser')
            ) : t('profile.guestUser')}
          </h2>
        </div>

        {/* Menu Items */}
        <div className="w-full max-w-3xl flex flex-col gap-4">
          {menuItems.map((item, index) => (
            <button
              key={index}
              onClick={() => item.isLogout ? handleLogoutClick() : navigate(item.path)}
              className={`w-full bg-gradient-to-b from-[#965C3F]/50 via-white/10 to-[#4B698B]/50 backdrop-blur-md border border-white/10 rounded-full py-4 px-10 flex items-center ${item.isLogout ? 'justify-start gap-6' : 'justify-between'} transition-all duration-300 shadow-lg`}
            >
              <div className="flex items-center gap-6">
                <i className={`${item.icon} ${item.isLogout ? 'text-[#152652]' : 'text-white'} text-xl`}></i>
                <span className={`text-xl font-medium ${item.isLogout ? 'text-[#152652]' : 'text-white/90'}`}>
                  {item.label}
                </span>
              </div>
              {!item.isLogout && (
                <i className={`fa-solid ${isRTL ? 'fa-chevron-left' : 'fa-chevron-right'} text-white/40 text-lg`}></i>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      <LogoutModal 
        isOpen={showLogoutModal} 
        onClose={() => setShowLogoutModal(false)} 
        onConfirm={confirmLogout} 
      />
    </div>
  );
}
