import React, { useState, useEffect, useRef } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import { extractRoles, rolesAreAdmin, rolesAreProvider } from '../../utils/auth';
import LanguageToggle from '../../components/LanguageToggle/LanguageToggle';
import bgImg from '../../assets/signuplogin_bg.jpeg';
import loginImg from '../../assets/login.jpeg';
import logo from '../../assets/logo.png';
import img1 from '../../assets/1.png';
import img2 from '../../assets/2.png';
import img3 from '../../assets/3.png';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [showGoogleChooser, setShowGoogleChooser] = useState(false);
  const [googleStep, setGoogleStep] = useState('choose'); // 'choose' | 'button'
  const googleAccountType = useRef('TOURIST');
  const googleBtnRef = useRef(null);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');

  /* Force the page direction on entry so the layout is correct right after a
     logout redirect — a previous page's unmount may have left <html> as ltr,
     and App's language-only effect won't re-run on this route change. */
  useEffect(() => {
    document.documentElement.style.direction = isRTL ? 'rtl' : '';
  }, [isRTL]);

  /* Decode a JWT payload. The backend's Google sign-in returns the user's role
     and provider status only inside the token (not at the top level of the JSON
     body), so we read them from here to route the user correctly. */
  const decodeJwt = (token) => {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
      );
      return JSON.parse(json);
    } catch {
      return {};
    }
  };

  /* Persist token/roles/profile bits from an auth response and return the flags
     the router needs, so callers can decide where to send the user. */
  const persistSession = (data) => {
    const token = data.token || data.data?.token || data.data;
    let claims = {};
    if (token && typeof token === 'string') {
      localStorage.setItem('token', token);
      claims = decodeJwt(token);
    }

    const firstName = data.firstName || data.data?.firstName || claims.firstName || '';
    if (firstName) localStorage.setItem('firstName', firstName);

    const userLang = data.preferredLanguage || data.data?.preferredLanguage;
    if (userLang) {
      const langMap = { AR: 'ar', EN: 'en', ar: 'ar', en: 'en' };
      i18n.changeLanguage(langMap[userLang] || userLang.toLowerCase());
    }

    const providerStatus = data.providerStatus || data.data?.providerStatus || claims.providerStatus;
    const rejectionReason = data.rejectionReason || data.data?.rejectionReason || claims.rejectionReason;
    if (providerStatus) localStorage.setItem('providerStatus', providerStatus);
    if (rejectionReason) localStorage.setItem('rejectionReason', rejectionReason);

    /* Roles can come from the response body or, for Google sign-in, only from
       the token — prefer whichever actually has them. */
    let roles = extractRoles(data);
    if (!roles.length && claims.roles) roles = extractRoles({ roles: claims.roles });
    localStorage.setItem('roles', JSON.stringify(roles));

    const isProfileComplete =
      data.isProfileComplete ?? data.data?.isProfileComplete ?? claims.isProfileComplete;

    return {
      roles,
      isAdminUser: rolesAreAdmin(roles),
      isProviderUser: rolesAreProvider(roles),
      isProfileComplete,
      providerStatus,
    };
  };

  /* Route a user to the right home based on their role/onboarding state. */
  const routeAfterAuth = ({ isAdminUser, isProviderUser, isProfileComplete, providerStatus }) => {
    const providerService = localStorage.getItem('providerService');
    if (isAdminUser) {
      navigate('/admin');
    } else if (isProviderUser) {
      if (providerService === 'PENDING') navigate('/select-service');
      else if (providerService && !providerStatus) navigate('/provider-verification');
      else if (isProfileComplete === false) navigate('/provider-complete-profile');
      else if (providerStatus === 'PENDING' || providerStatus === 'REJECTED') navigate('/application-status');
      else navigate('/provider/home');
    } else if (isProfileComplete === false) {
      navigate('/complete-profile');
    } else {
      navigate('/home');
    }
  };

  /* Shared post-authentication handling for password login: persist then route. */
  const completeAuth = (data) => routeAfterAuth(persistSession(data));

  const validationSchema = Yup.object({
    email: Yup.string().email(t('login.invalidEmail')).required(t('login.emailRequired')),
    password: Yup.string().required(t('login.passwordRequired')),
  });

  const formik = useFormik({
    initialValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
    validationSchema,
    onSubmit: async (values) => {
      setServerError('');
      setIsLoading(true);
      try {
        const response = await axios.post(
          `${API_BASE_URL}/api/v1/auth/login`,
          {
            email: values.email,
            password: values.password,
          },
          {
            headers: {
              'ngrok-skip-browser-warning': 'true'
            },
          }
        );
        console.log('Login success:', response.data);
        completeAuth(response.data);
      } catch (error) {
        console.error('Login error:', error);
        setServerError(error.response?.data?.message || t('login.loginError'));
      } finally {
        setIsLoading(false);
      }
    },
  });

  /* ── Google Sign-In (Google Identity Services) ── */
  const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  // Exchange the Google ID token for our own session via the backend.
  const onGoogleCredential = async (resp) => {
    const idToken = resp?.credential;
    if (!idToken) return;
    setServerError('');
    setIsLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/v1/auth/google`,
        { idToken, accountType: googleAccountType.current },
        { headers: { 'ngrok-skip-browser-warning': 'true', 'Content-Type': 'application/json' } },
      );
      const info = persistSession(res.data?.data ?? res.data);
      const accountType = googleAccountType.current;
      setShowGoogleChooser(false);

      /* Brand-new Google account (profile not completed and no provider
         application yet): run the first-time onboarding once, based on the type
         the user picked before signing in. Providers are created with the
         provider role on the backend (via accountType above) so that the later
         /providers/register call is accepted. */
      if (info.isProfileComplete === false && !info.providerStatus) {
        if (accountType === 'PROVIDER') {
          localStorage.setItem('providerService', 'PENDING');
          navigate('/select-service');
        } else {
          localStorage.removeItem('providerService');
          navigate('/complete-profile');
        }
      } else {
        /* Returning user (or one mid-application): go straight to their home —
           never loop them back through service selection. Clear any stale
           onboarding intent first so the router uses the real backend state. */
        localStorage.removeItem('providerService');
        routeAfterAuth(info);
      }
    } catch (error) {
      console.error('Google auth error:', error.response?.data || error.message);
      setServerError(error.response?.data?.message || t('login.loginError'));
    } finally {
      setIsLoading(false);
    }
  };

  // Load the GIS script once and initialize the client.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const init = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: onGoogleCredential,
      });
      setGoogleReady(true);
    };
    if (window.google?.accounts?.id) { init(); return; }
    const existing = document.getElementById('gsi-client');
    if (existing) { existing.addEventListener('load', init); return; }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.id = 'gsi-client';
    script.async = true;
    script.defer = true;
    script.onload = init;
    document.body.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [GOOGLE_CLIENT_ID]);

  // Step 1: clicking the button asks which account type to use. We need this
  // *before* signing in because the backend creates a brand-new Google account
  // with that role — a provider must be created as a provider so the later
  // /providers/register call is accepted. (Returning users keep whatever role
  // they already have; their onboarding is not repeated — see onGoogleCredential.)
  const handleGoogleLogin = () => {
    if (!GOOGLE_CLIENT_ID) {
      setServerError(isRTL
        ? 'تسجيل الدخول بجوجل غير مُهيّأ (مفقود مُعرّف العميل).'
        : 'Google sign-in is not configured (missing client ID).');
      return;
    }
    if (!googleReady || !window.google?.accounts?.id) return;
    // Always ask for the account type first — the choice is then sent with the
    // credential so a brand-new account is created with the right role. Returning
    // users keep their existing role regardless of what they pick here, and their
    // onboarding is not repeated (see onGoogleCredential).
    setGoogleStep('choose');
    setShowGoogleChooser(true);
  };

  // Step 2: remember the chosen account type, then reveal Google's official
  // sign-in button. We render Google's own button instead of calling prompt(),
  // because the One Tap prompt is silently suppressed when third-party cookies
  // are blocked or after a few dismissals — the rendered button always works.
  const startGoogleLogin = (accountType) => {
    googleAccountType.current = accountType;
    if (accountType === 'PROVIDER') localStorage.setItem('providerService', 'PENDING');
    else localStorage.removeItem('providerService');
    setGoogleStep('button');
  };

  // Render Google's official button into the modal once we reach the button step.
  useEffect(() => {
    if (!showGoogleChooser || googleStep !== 'button') return;
    if (!window.google?.accounts?.id || !googleBtnRef.current) return;
    googleBtnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'filled_blue',
      size: 'large',
      type: 'standard',
      text: 'continue_with',
      shape: 'pill',
      width: 280,
      locale: isRTL ? 'ar' : 'en',
    });
  }, [showGoogleChooser, googleStep, isRTL]);

  // Close the chooser and reset it back to the account-type step.
  const closeGoogleChooser = () => {
    setShowGoogleChooser(false);
    setGoogleStep('choose');
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full relative flex items-center justify-center overflow-hidden bg-black ${isRTL ? 'font-arabic' : ''}`}
    >
      <LanguageToggle />

      {/* Background Split Layer */}
      <div className="absolute inset-0 flex flex-col lg:flex-row z-0 pointer-events-none overflow-hidden bg-black">
        <div className="lg:w-[50.1%] w-full h-1/2 lg:h-full relative overflow-hidden transition-all duration-300">
          <div
            className="absolute inset-0 bg-cover bg-center blur-[2px] scale-110 opacity-70"
            style={{ backgroundImage: `url(${loginImg})` }}
          />
        </div>
        <div className="flex-1 h-1/2 lg:h-full relative overflow-hidden transition-all duration-300 lg:-ml-[0.1%] bg-black">
          <div
            className="absolute inset-0 bg-cover bg-center blur-[2px] scale-110 opacity-70"
            style={{ backgroundImage: `url(${bgImg})` }}
          />
          <div className="absolute inset-0 bg-black/10"></div>
        </div>
      </div>

      <div className="z-10 w-full grid grid-cols-1 lg:grid-cols-2 h-full min-h-screen">
        {/* Left Side: Branding & Gallery */}
        <div className="hidden lg:flex flex-col items-center justify-center text-center text-white p-10">
          <h1 className="text-5xl font-bold leading-tight mb-4">
            {t('login.title')}
          </h1>
          <p className="text-xl text-white/90 mb-8 max-w-md">
            {t('login.subtitle')}
          </p>

          {/* Gallery Checklist Images - Overlapping Layout */}
          <div className="flex mt-6">
            <div className="w-[110px] h-[131px] rounded-[24px] overflow-hidden z-0 relative">
              <img src={img1} alt="gallery-1" className="w-full h-full object-cover" />
            </div>
            <div className="w-[110px] h-[131px] rounded-[24px] overflow-hidden z-10 -ms-8 relative">
              <img src={img2} alt="gallery-2" className="w-full h-full object-cover" />
            </div>
            <div className="w-[110px] h-[131px] rounded-[24px] overflow-hidden z-0 -ms-8 relative">
              <img src={img3} alt="gallery-3" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="flex flex-col items-center justify-center p-10">
          <div className="flex flex-col items-center text-white text-center">
            <img src={logo} alt="Sawah Logo" className="h-72 object-contain" />
            <p className="text-2xl mb-15">{t('login.welcomeText')}</p>
          </div>

          {/* Form Container */}
          <div className="w-full max-w-[450px] bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-md border border-white/20 rounded-3xl p-8 shadow-2xl">
            <h2 className="text-2xl font-semibold text-white text-center mb-6">{t('login.logIn')}</h2>

            {serverError && (
              <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-full mb-4 text-center">
                {serverError}
              </div>
            )}

            <form onSubmit={formik.handleSubmit} className="flex flex-col gap-5 items-center">
              {/* Email */}
              <div className="w-[85%] flex flex-col">
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder={t('login.emailPlaceholder')}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.email}
                  className={`w-full bg-transparent border ${formik.touched.email && formik.errors.email ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white text-sm placeholder-white/70 outline-none focus:border-white transition-colors`}
                />
                {formik.touched.email && formik.errors.email && (
                  <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.email}</span>
                )}
              </div>

              {/* Password */}
              <div className="w-[85%] flex flex-col">
                <div className="relative w-full">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t('login.passwordPlaceholder')}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.password}
                    className={`w-full bg-transparent border ${formik.touched.password && formik.errors.password ? 'border-red-500' : 'border-[#2F5585]'} rounded-full px-5 py-3 text-white text-sm placeholder-white/70 outline-none focus:border-white transition-colors`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute ${isRTL ? 'left-5' : 'right-5'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white`}
                  >
                    <i className={`fa-regular ${showPassword ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                  </button>
                </div>
                {formik.touched.password && formik.errors.password && (
                  <span className={`text-red-400 text-[10px] mt-1 ${isRTL ? 'mr-4' : 'ml-4'}`}>{formik.errors.password}</span>
                )}
              </div>

              {/* Actions: Remember Me & Forgot Password */}
              <div className="flex items-center justify-between w-[85%] px-1">
                <div className="flex items-center gap-2">
                  <input
                    id="rememberMe"
                    name="rememberMe"
                    type="checkbox"
                    onChange={formik.handleChange}
                    checked={formik.values.rememberMe}
                    className="w-4 h-4 cursor-pointer accent-[#2F5585]"
                  />
                  <label htmlFor="rememberMe" className="text-xs text-white/80 cursor-pointer select-none">
                    {t('login.rememberMe')}
                  </label>
                </div>
                <Link to="/forgot-password" title="Click here to reset your password" className="text-xs text-white/80 hover:text-white hover:underline">
                  {t('login.forgotPassword')}
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className={`w-[85%] ${isLoading ? 'bg-[#4B698B]/50' : 'bg-[#425473] hover:bg-[#34445E] hover:scale-[1.02]'} text-[#F5E6D3] font-semibold rounded-full py-2.5 mt-2 transition-all shadow-lg flex items-center justify-center gap-2 border border-white/5`}
              >
                {isLoading ? (
                  <>
                    <i className="fa-solid fa-spinner animate-spin"></i>
                    {t('login.loggingIn')}
                  </>
                ) : t('login.logIn')}
              </button>

              {/* Signup Link */}
              <div className="text-center mt-2">
                <span className="text-white/60 text-[11px]">{t('login.noAccount')} </span>
                <Link to="/signup-role" className="text-white text-[11px] font-semibold hover:underline">
                  {t('login.signUp')}
                </Link>
              </div>

              {/* Social Login Separator */}
              <div className="flex items-center gap-3 w-[85%] mt-2">
                <div className="flex-1 h-[1px] bg-white/20" />
                <span className="text-white/40 text-[9px] whitespace-nowrap">{t('login.socialLogin')}</span>
                <div className="flex-1 h-[1px] bg-white/20" />
              </div>

              {/* Google sign-in */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                aria-label="Sign in with Google"
                className="mt-1 flex items-center justify-center gap-3 w-[85%] py-2.5 rounded-full bg-white text-[#3c4043] text-sm font-semibold shadow-md hover:shadow-lg hover:bg-gray-50 active:scale-[0.99] transition-all"
              >
                <i className="fa-brands fa-google text-[#4285F4] text-base" />
                {isRTL ? 'المتابعة عبر جوجل' : 'Continue with Google'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Google account-type chooser */}
      {showGoogleChooser && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeGoogleChooser} />
          <div className="relative z-10 w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#965C3F]/60 via-white/10 to-[#4B698B]/70 backdrop-blur-2xl border border-white/15 p-6 shadow-2xl">
            <h3 className="text-white font-bold text-center text-lg mb-1">
              {isRTL ? 'تسجيل الدخول بجوجل' : 'Continue with Google'}
            </h3>

            {googleStep === 'choose' ? (
              <>
                <p className="text-white/70 text-sm text-center mb-5">
                  {isRTL ? 'اختر نوع الحساب' : 'Choose your account type'}
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => startGoogleLogin('TOURIST')}
                    className="flex items-center justify-center gap-3 rounded-2xl py-3.5 text-white font-semibold bg-white/10 border border-white/20 hover:bg-white/20 transition"
                  >
                    <i className="fa-solid fa-users" /> {t('signupRole.asTourist')}
                  </button>
                  <button
                    type="button"
                    onClick={() => startGoogleLogin('PROVIDER')}
                    className="flex items-center justify-center gap-3 rounded-2xl py-3.5 text-white font-semibold bg-white/10 border border-white/20 hover:bg-white/20 transition"
                  >
                    <i className="fa-solid fa-user-gear" /> {t('signupRole.asProvider')}
                  </button>
                  <button
                    type="button"
                    onClick={closeGoogleChooser}
                    className="rounded-full py-2.5 text-white/80 text-sm font-medium hover:text-white transition mt-1"
                  >
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-white/70 text-sm text-center mb-5">
                  {isRTL ? 'تابع باستخدام حساب جوجل الخاص بك' : 'Continue with your Google account'}
                </p>
                <div className="flex flex-col items-center gap-3">
                  {/* Google renders its official sign-in button here */}
                  <div ref={googleBtnRef} className="flex justify-center min-h-11" />
                  <button
                    type="button"
                    onClick={closeGoogleChooser}
                    className="rounded-full py-2.5 text-white/80 text-sm font-medium hover:text-white transition mt-1"
                  >
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
