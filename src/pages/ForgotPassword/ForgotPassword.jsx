import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import signupBg from '../../assets/signuplogin_bg.jpeg';
import logo from '../../assets/logo.png';
import LanguageToggle from '../../components/LanguageToggle/LanguageToggle';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
  const [step, setStep] = useState('email'); // 'email', 'otp', 'reset'
  const [serverError, setServerError]   = useState('');
  const [successMsg, setSuccessMsg]     = useState('');
  const [isLoading, setIsLoading]       = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const validationSchema = Yup.object({
    email: Yup.string()
      .email(isRTL ? 'بريد إلكتروني غير صالح' : 'Invalid email address')
      .required(isRTL ? 'البريد الإلكتروني مطلوب' : 'Email is required'),
    otp: step === 'otp' || step === 'reset'
      ? Yup.string().required(isRTL ? 'الرمز مطلوب' : 'Code is required')
      : Yup.string(),
    newPassword: step === 'reset'
      ? Yup.string()
        .required(isRTL ? 'كلمة المرور الجديدة مطلوبة' : 'New password is required')
        .min(8, isRTL ? '8 أحرف على الأقل' : 'At least 8 characters')
      : Yup.string(),
    confirmPassword: step === 'reset'
      ? Yup.string()
        .required(isRTL ? 'يرجى تأكيد كلمة المرور' : 'Please confirm your password')
        .oneOf([Yup.ref('newPassword'), null], isRTL ? 'كلمتا المرور غير متطابقتين' : 'Passwords must match')
      : Yup.string(),
  });

  const formik = useFormik({
    initialValues: {
      email: '',
      otp: '',
      newPassword: '',
      confirmPassword: '',
    },
    validationSchema,
    onSubmit: async (values) => {
      setServerError('');
      setSuccessMsg('');
      setIsLoading(true);
      try {
        if (step === 'email') {
          const res = await axios.post(
            `${API_BASE_URL}/api/v1/auth/forgot-password`,
            { email: values.email },
            {
              headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true',
              }
            }
          );
          console.log('forgot-password response:', res.data);
          setSuccessMsg(isRTL
            ? 'تم إرسال رمز التحقق إلى بريدك الإلكتروني.'
            : 'A verification code has been sent to your email.');
          setStep('otp');
        } else if (step === 'otp') {
          // In this specific flow, we might just collect the code and go to next step
          // or verify it. Assuming the API needs all 3 at once in the final step.
          setStep('reset');
        } else if (step === 'reset') {
          await axios.post(
            `${API_BASE_URL}/api/v1/auth/reset-password`,
            {
              email: values.email,
              otp: values.otp,
              newPassword: values.newPassword,
            },
            {
              headers: {
                'ngrok-skip-browser-warning': 'true'
              }
            }
          );
          navigate('/login');
        }
      } catch (error) {
        console.error('Password reset error:', error.response?.data || error.message);
        setServerError(
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          (isRTL ? 'حدث خطأ. يرجى المحاولة مرة أخرى.' : 'An error occurred. Please try again.')
        );
      } finally {
        setIsLoading(false);
      }
    },
  });

  const getHeading = () => {
    if (step === 'reset') return isRTL ? 'إنشاء كلمة مرور جديدة' : 'Create a New Password';
    return isRTL ? 'نسيت كلمة المرور' : 'Forget Password';
  };

  const handleBack = () => {
    if (step === 'otp') setStep('email');
    else if (step === 'reset') setStep('otp');
    else navigate(-1);
  };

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
        <div className="absolute inset-0 bg-black/20"></div>
      </div>

      {/* Back Button */}
      <button
        onClick={handleBack}
        className={`absolute top-8 ${isRTL ? 'right-8' : 'left-8'} text-white text-3xl hover:scale-110 transition-transform cursor-pointer z-50`}
      >
        <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
      </button>

      <div className="z-10 w-full max-w-[900px] flex flex-col items-center px-4">
        {/* Logo area */}
        <div className="flex flex-col items-center text-white mb-8">
          <img src={logo} alt="Sawah Logo" className="h-48 object-contain" />
          <p className="text-2xl mt-2">{isRTL ? 'أهلاً بك في مصر' : 'Welcome To Egypt'}</p>
        </div>

        {/* Glassmorphism Form Container */}
        <div className="w-full max-w-[500px] bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-xl border border-white/20 rounded-[40px] p-10 shadow-2xl flex flex-col items-center">
          <h2 className="text-2xl font-semibold text-white mb-10">{getHeading()}</h2>

          {serverError && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-full mb-6 text-center w-[85%]">
              {serverError}
            </div>
          )}
          {successMsg && (
            <div className="bg-green-500/20 border border-green-500/50 text-green-200 text-sm py-2 px-4 rounded-full mb-6 text-center w-[85%]">
              {successMsg}
            </div>
          )}

          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-6 items-center w-full">
            {step === 'email' && (
              <div className="w-[85%] flex flex-col">
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder={isRTL ? 'البريد الإلكتروني' : 'Email'}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.email}
                  className={`w-full bg-transparent border ${formik.touched.email && formik.errors.email ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-6 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-all`}
                />
              </div>
            )}

            {step === 'otp' && (
              <div className="w-[85%] flex flex-col">
                <input
                  id="otp"
                  name="otp"
                  type="text"
                  placeholder={isRTL ? 'أدخل الرمز' : 'Enter Code'}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.otp}
                  className={`w-full bg-transparent border ${formik.touched.otp && formik.errors.otp ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-6 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-all`}
                />
              </div>
            )}

            {step === 'reset' && (
              <>
                <div className="w-[85%] flex flex-col relative">
                  <input
                    id="newPassword"
                    name="newPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder={isRTL ? 'كلمة المرور الجديدة' : 'New Password'}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.newPassword}
                    className={`w-full bg-transparent border ${formik.touched.newPassword && formik.errors.newPassword ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-6 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-all`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white`}
                  >
                    <i className={`fa-regular ${showPassword ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                  </button>
                </div>
                <div className="w-[85%] flex flex-col">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder={isRTL ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.confirmPassword}
                    className={`w-full bg-transparent border ${formik.touched.confirmPassword && formik.errors.confirmPassword ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-6 py-3 text-white placeholder-white/70 outline-none focus:border-white transition-all`}
                  />
                </div>
              </>
            )}

            {/* Error Messages for Formik */}
            {formik.errors[step === 'email' ? 'email' : step === 'otp' ? 'otp' : 'newPassword'] && formik.touched[step === 'email' ? 'email' : step === 'otp' ? 'otp' : 'newPassword'] && (
              <span className="text-red-400 text-xs text-center">{formik.errors[step === 'email' ? 'email' : step === 'otp' ? 'otp' : 'newPassword']}</span>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className={`w-[85%] ${isLoading ? 'bg-[#4B698B]/50' : 'bg-[#425473] hover:bg-[#34445E] hover:scale-[1.02]'} text-[#F5E6D3] font-semibold rounded-full py-3 mt-6 transition-all shadow-lg flex items-center justify-center gap-2 border border-white/5`}
            >
              {isLoading ? (
                <i className="fa-solid fa-spinner animate-spin"></i>
              ) : (isRTL ? 'متابعة' : 'Continue')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
