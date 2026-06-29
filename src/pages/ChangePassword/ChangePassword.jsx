import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import editprofile_bg from '../../assets/editprofile.jpg';

export default function ChangePassword() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  /* ── Move the page scrollbar to the left in Arabic. ── */
  useEffect(() => {
    if (!isRTL) return;
    const prev = document.documentElement.style.direction;
    document.documentElement.style.direction = 'rtl';
    return () => { document.documentElement.style.direction = prev; };
  }, [isRTL]);

  const formik = useFormik({
    initialValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    validationSchema: Yup.object({
      currentPassword: Yup.string().required(t('changePassword.currentPasswordRequired')),
      newPassword: Yup.string()
        .min(8, t('changePassword.passwordMinLength'))
        .required(t('changePassword.newPasswordRequired')),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('newPassword'), null], t('changePassword.passwordsMustMatch'))
        .required(t('changePassword.confirmPasswordRequired')),
    }),
    onSubmit: async (values, { resetForm }) => {
      setServerError('');
      setSuccessMessage('');
      setIsSubmitting(true);
      
      try {
        const token = localStorage.getItem('token');
        const response = await axios.patch(
          `${API_BASE_URL}/api/v1/users/change-password`,
          {
            oldPassword: values.currentPassword,
            newPassword: values.newPassword,
          },
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'ngrok-skip-browser-warning': 'true',
            },
          }
        );
        
        setSuccessMessage(response.data?.message || t('changePassword.successMessage'));
        resetForm();
        
        // Clear message after 5 seconds
        setTimeout(() => setSuccessMessage(''), 5000);
      } catch (err) {
        console.error('Change password error:', err);
        setServerError(err.response?.data?.message || err.response?.data?.error || t('changePassword.errorMessage'));
      } finally {
        setIsSubmitting(false);
      }
    },
  });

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
            onClick={() => navigate('/account-security')}
            className="text-white text-3xl hover:scale-110 transition-transform"
          >
            <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
          </button>
          <h1 className="text-3xl font-medium text-white tracking-wide">{t('changePassword.title')}</h1>
        </div>

        {/* Form */}
        <form onSubmit={formik.handleSubmit} className="w-full max-w-3xl flex flex-col gap-8 mx-auto">
          {serverError && (
            <div className="w-full bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-3 px-6 rounded-lg mb-2">
              {serverError}
            </div>
          )}
          {successMessage && (
            <div className="w-full bg-green-500/20 border border-green-500/50 text-green-100 text-sm py-3 px-6 rounded-lg mb-2">
              {successMessage}
            </div>
          )}

          {/* Current Password */}
          <div className="flex flex-col gap-2">
            <label className="text-white font-semibold ml-2">{t('changePassword.currentPassword')}</label>
            <div className="relative">
              <input
                type={showCurrentPassword ? "text" : "password"}
                name="currentPassword"
                placeholder="********"
                {...formik.getFieldProps('currentPassword')}
                className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-[#706265]/20 to-[#4B698B]/20 border ${formik.touched.currentPassword && formik.errors.currentPassword ? 'border-red-500' : 'border-[#4B698B]/50'} rounded-full px-6 py-5 text-white placeholder-white/30 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md text-lg tracking-widest`}
              />
              <button 
                type="button" 
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className={`absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors`}
              >
                <i className={`fa-solid ${showCurrentPassword ? 'fa-eye' : 'fa-eye-slash'} text-xl`}></i>
              </button>
            </div>
            {formik.touched.currentPassword && formik.errors.currentPassword && (
              <span className="text-red-400 text-xs ml-4 mt-1">{formik.errors.currentPassword}</span>
            )}
          </div>

          {/* New Password */}
          <div className="flex flex-col gap-2 relative">
            <label className="text-white font-semibold ml-2">{t('changePassword.newPassword')}</label>
            <div className="relative">
               <input
                type={showNewPassword ? "text" : "password"}
                name="newPassword"
                placeholder="*********"
                {...formik.getFieldProps('newPassword')}
                className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-[#706265]/20 to-[#4B698B]/20 border ${formik.touched.newPassword && formik.errors.newPassword ? 'border-red-500' : 'border-[#4B698B]/50'} rounded-full px-6 py-5 text-white placeholder-white/30 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md text-lg tracking-widest`}
              />
              <button 
                type="button" 
                onClick={() => setShowNewPassword(!showNewPassword)}
                className={`absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors`}
              >
                <i className={`fa-solid ${showNewPassword ? 'fa-eye' : 'fa-eye-slash'} text-xl`}></i>
              </button>
            </div>
            {formik.touched.newPassword && formik.errors.newPassword && (
              <span className="text-red-400 text-xs ml-4 mt-1">{formik.errors.newPassword}</span>
            )}
          </div>

          {/* Confirm New Password */}
          <div className="flex flex-col gap-2 relative">
            <label className="text-white font-semibold ml-2">{t('changePassword.confirmNewPassword')}</label>
            <div className="relative">
               <input
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                placeholder="*********"
                {...formik.getFieldProps('confirmPassword')}
                className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-[#706265]/20 to-[#4B698B]/20 border ${formik.touched.confirmPassword && formik.errors.confirmPassword ? 'border-red-500' : 'border-[#4B698B]/50'} rounded-full px-6 py-5 text-white placeholder-white/30 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md text-lg tracking-widest`}
              />
              <button 
                type="button" 
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className={`absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors`}
              >
                <i className={`fa-solid ${showConfirmPassword ? 'fa-eye' : 'fa-eye-slash'} text-xl`}></i>
              </button>
            </div>
            {formik.touched.confirmPassword && formik.errors.confirmPassword && (
              <span className="text-red-400 text-xs ml-4 mt-1">{formik.errors.confirmPassword}</span>
            )}
          </div>
          
          <div className="flex justify-center mt-6">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full max-w-[280px] h-14 bg-gradient-to-r from-[#4B698B] to-[#2F5585] text-white font-bold text-lg rounded-full transition-all duration-300 shadow-[0_10px_30px_rgba(47,85,133,0.3)] hover:scale-105 active:scale-95 flex items-center justify-center disabled:opacity-50"
            >
              {isSubmitting ? (
                <i className="fa-solid fa-spinner animate-spin"></i>
              ) : t('changePassword.saveChanges')}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
