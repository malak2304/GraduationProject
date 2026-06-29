import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import signupBg from '../../assets/signuplogin_bg.jpeg';
import logo from '../../assets/logo.png';
import LanguageToggle from '../../components/LanguageToggle/LanguageToggle';

export default function Signup() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');

  const providerService = localStorage.getItem('providerService');
  const isProvider = !!providerService;

  const validationSchema = Yup.object({
    firstName: Yup.string().required(t('signup.firstNameRequired')),
    lastName: Yup.string().required(t('signup.lastNameRequired')),
    email: Yup.string().email(t('signup.invalidEmail')).required(t('signup.emailRequired')),
    password: Yup.string()
      .min(6, t('signup.passwordMin'))
      .required(t('signup.passwordRequired')),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref('password'), null], t('signup.passwordsMatch'))
      .required(t('signup.confirmRequired')),
  });

  const formik = useFormik({
    initialValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      rememberMe: false,
    },
    validationSchema,
    onSubmit: async (values) => {
      setServerError('');
      setIsLoading(true);
      try {
        const endpoint = isProvider 
          ? `${API_BASE_URL}/api/v1/auth/provider/sign-up`
          : `${API_BASE_URL}/api/v1/auth/sign-up`;

        const response = await axios.post(
          endpoint,
          {
            firstName: values.firstName,
            lastName: values.lastName,
            email: values.email,
            password: values.password,
          },
          {
            headers: {
              'ngrok-skip-browser-warning': 'true'
            },
          }
        );
        console.log('Signup success:', response.data);
        
        // Navigate to login after successful signup
        navigate('/login');
      } catch (error) {
        console.error('Signup error:', error);
        setServerError(error.response?.data?.message || t('signup.signupError'));
      } finally {
        setIsLoading(false);
      }
    },
  });

  return (
    <div
      className={`min-h-screen w-full relative overflow-hidden bg-black flex flex-col items-center justify-center ${isRTL ? 'font-arabic' : ''}`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <LanguageToggle />

      {/* Blurred Background Image */}
      <div className="absolute inset-0 w-full h-full z-0">
        <img
          src={signupBg}
          alt="Background"
          className="w-full h-full object-cover blur-[2px] scale-110 opacity-70"
        />
        <div className="absolute inset-0 bg-black/20"></div> {/* Optional overlay for better contrast */}
      </div>

      <div className="z-10 w-full max-w-[900px] flex flex-col items-center px-4 mb-20 mt-10">
        {/* Logo area */}
        <div className="flex flex-col items-center text-white">
          <img src={logo} alt="Sawah Logo" className="h-80 object-contain" />
          <p className="text-2xl mb-15">{t('signup.welcomeText')}</p>
        </div>

        {/* Glassmorphism Form Container */}
        <div className="w-full bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-md border border-white/20 rounded-3xl p-8 shadow-2xl">
          <h2 className="text-2xl font-semibold text-white text-center mb-6">
            {isProvider ? t('signup.providerTitle') : t('signup.title')}
          </h2>

          {serverError && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-full mb-4 text-center">
              {serverError}
            </div>
          )}

          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4 items-center w-full">
            {/* First Name */}
            <div className="w-[60%] flex flex-col">
              <input
                id="firstName"
                name="firstName"
                type="text"
                placeholder={t('signup.firstNamePlaceholder')}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                value={formik.values.firstName}
                className={`w-full bg-transparent border ${formik.touched.firstName && formik.errors.firstName ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-colors`}
              />
              {formik.touched.firstName && formik.errors.firstName && (
                <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.firstName}</span>
              )}
            </div>

            {/* Last Name */}
            <div className="w-[60%] flex flex-col">
              <input
                id="lastName"
                name="lastName"
                type="text"
                placeholder={t('signup.lastNamePlaceholder')}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                value={formik.values.lastName}
                className={`w-full bg-transparent border ${formik.touched.lastName && formik.errors.lastName ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-colors`}
              />
              {formik.touched.lastName && formik.errors.lastName && (
                <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.lastName}</span>
              )}
            </div>

            {/* Email */}
            <div className="w-[60%] flex flex-col">
              <input
                id="email"
                name="email"
                type="email"
                placeholder={t('signup.emailPlaceholder')}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                value={formik.values.email}
                className={`w-full bg-transparent border ${formik.touched.email && formik.errors.email ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-colors`}
              />
              {formik.touched.email && formik.errors.email && (
                <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.email}</span>
              )}
            </div>

            {/* Password */}
            <div className="w-[60%] flex flex-col">
              <div className="relative w-full">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={t('signup.passwordPlaceholder')}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.password}
                  className={`w-full bg-transparent border ${formik.touched.password && formik.errors.password ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-colors`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute ${isRTL ? 'left-5' : 'right-5'} top-1/2 -translate-y-1/2 text-white/70 hover:text-white`}
                >
                  <i className={`fa-regular ${showPassword ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                </button>
              </div>
              {formik.touched.password && formik.errors.password && (
                <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.password}</span>
              )}
            </div>

            {/* Confirm Password */}
            <div className="w-[60%] flex flex-col">
              <div className="relative w-full">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder={t('signup.confirmPasswordPlaceholder')}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.confirmPassword}
                  className={`w-full bg-transparent border ${formik.touched.confirmPassword && formik.errors.confirmPassword ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-colors`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className={`absolute ${isRTL ? 'left-5' : 'right-5'} top-1/2 -translate-y-1/2 text-white/70 hover:text-white`}
                >
                  <i className={`fa-regular ${showConfirmPassword ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                </button>
              </div>
              {formik.touched.confirmPassword && formik.errors.confirmPassword && (
                <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.confirmPassword}</span>
              )}
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-2 mt-1 px-2 w-[60%]">
              <input
                id="rememberMe"
                name="rememberMe"
                type="checkbox"
                onChange={formik.handleChange}
                checked={formik.values.rememberMe}
                className="w-4 h-4 cursor-pointer accent-[#2F5585]"
              />
              <label htmlFor="rememberMe" className="text-sm text-white cursor-pointer select-none">
                {t('signup.rememberMe')}
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-[60%] ${isLoading ? 'bg-[#4B698B]/50' : 'bg-[#425473] hover:bg-[#34445E] hover:scale-[1.02]'} text-[#F5E6D3] font-semibold rounded-full py-3 mt-4 transition-all shadow-lg border border-white/5 relative`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="fa-solid fa-spinner animate-spin"></i>
                  {t('signup.processing')}
                </span>
              ) : t('signup.signUp')}
            </button>

            {/* Login Link */}
            <div className="text-center mt-2">
              <span className="text-white/80 text-sm">{t('signup.haveAccount')} </span>
              <Link to="/login" className="text-[#4B698B] text-sm font-semibold hover:underline">
                {t('signup.logIn')}
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
} 
