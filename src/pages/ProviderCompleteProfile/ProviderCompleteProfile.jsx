import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import API_BASE_URL from '../../apiConfig';
import logo from '../../assets/logo.png';
import bgImg from '../../assets/signuplogin_bg.jpeg';
import LanguageToggle from '../../components/LanguageToggle/LanguageToggle';

export default function ProviderCompleteProfile() {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const fileInputRef = useRef(null);
    const [serverError, setServerError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);

    const formik = useFormik({
        initialValues: {
            bio: '',
            phoneNumber: '',
            country: '',
            gender: '',
            preferredLanguage: '',
            image: null,
        },
        validationSchema: Yup.object({
            bio: Yup.string()
                .min(20, t('completeProfile.bioMin'))
                .max(500, t('completeProfile.bioMax'))
                .required(t('completeProfile.bioRequired')),
            phoneNumber: Yup.string().required(t('completeProfile.phoneRequired')),
            country: Yup.string().required(t('completeProfile.countryRequired')),
            gender: Yup.string().required(t('completeProfile.genderRequired')),
            preferredLanguage: Yup.string().required(t('completeProfile.langRequired')),
        }),
        onSubmit: async (values) => {
            setServerError('');
            setIsSubmitting(true);
            try {
                const token = localStorage.getItem('token');

                const providerDto = {
                    bio: values.bio,
                    phoneNumber: values.phoneNumber,
                    country: values.country,
                    gender: values.gender,
                    preferredLanguage: values.preferredLanguage,
                };

                const formData = new FormData();
                formData.append('provider', new Blob([JSON.stringify(providerDto)], { type: 'application/json' }));

                if (values.image) {
                    formData.append('image', values.image);
                }

                const response = await axios.put(`${API_BASE_URL}/api/v1/providers/complete-profile`, formData, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'ngrok-skip-browser-warning': 'true',
                    },
                });

                console.log('Provider Profile Completion successful:', response.data);
                // Switch the app language based on user's preferred language
                const langMap = { 'AR': 'ar', 'EN': 'en' };
                const appLang = langMap[values.preferredLanguage] || 'en';
                i18n.changeLanguage(appLang);
                navigate('/application-status');
            } catch (error) {
                console.error('Provider Profile Completion error:', error);
                const errorData = error.response?.data;
                if (errorData?.data) {
                    // Extract detailed errors like { preferredLanguage: "...", bio: "..." }
                    const detailedErrors = Object.values(errorData.data).join(' | ');
                    setServerError(detailedErrors || errorData.message || 'Validation failed');
                } else {
                    setServerError(errorData?.message || 'Failed to complete profile. Please try again.');
                }
            } finally {
                setIsSubmitting(false);
            }
        },
    });

    const handleImageChange = (e) => {
        const file = e.currentTarget.files[0];
        if (file) {
            formik.setFieldValue('image', file);
            setPreviewImage(URL.createObjectURL(file));
        }
    };

    return (
        <div className="min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden bg-black py-10">
            <LanguageToggle />

            {/* Background — fixed so it covers the viewport without adding to the
                page height (otherwise the page gets a second scrollbar). */}
            <div className="fixed inset-0 z-0">
                <img
                    src={bgImg}
                    alt="Background"
                    className="w-full h-full object-cover blur-[2px] scale-110 opacity-60"
                />
                <div className="absolute inset-0 bg-black/40"></div>
            </div>

            <div className="z-10 flex flex-col items-center w-full px-6 py-10">
                {/* Logo */}
                <div className="mb-2">
                    <img src={logo} alt="Sawah Logo" className="h-32 md:h-40 object-contain" />
                </div>

                {/* Title */}
                <h1 className="text-xl md:text-2xl font-medium text-white mb-6 tracking-wider">{t('completeProfile.welcome')}</h1>

                {/* Form Container */}
                <div className="w-full max-w-[500px] bg-gradient-to-b from-[#965C3F]/30 via-white/10 to-[#4B698B]/30 backdrop-blur-md border border-white/20 rounded-3xl p-8 shadow-2xl flex flex-col items-center">
                    <h2 className="text-2xl font-semibold text-white mb-6">{t('completeProfile.title')}</h2>

                    {serverError && (
                        <div className="w-full bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-xl mb-4 text-center">
                            {serverError}
                        </div>
                    )}

                    <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4 items-center w-full">

                        {/* Profile Picture Upload */}
                        <div className="flex flex-col items-center mb-2">
                            <div
                                className="relative w-28 h-28 rounded-full border border-white/30 bg-black/20 flex items-center justify-center overflow-hidden cursor-pointer hover:bg-black/40 transition-colors shadow-inner"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {previewImage ? (
                                    <img src={previewImage} alt="Preview" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-[85%] h-[85%] border-2 border-white/30 rounded-full flex items-center justify-center p-1">
                                        <i className="fa-solid fa-user text-5xl text-white/50 mt-2"></i>
                                    </div>
                                )}
                            </div>
                            <input
                                type="file"
                                ref={fileInputRef}
                                hidden
                                accept="image/*"
                                onChange={handleImageChange}
                            />
                        </div>

                        {/* Bio */}
                        <div className="w-full">
                            <textarea
                                name="bio"
                                placeholder={t('completeProfile.bio')}
                                rows="3"
                                {...formik.getFieldProps('bio')}
                                className={`w-full bg-black/20 border ${formik.touched.bio && formik.errors.bio ? 'border-red-500' : 'border-white/20'} rounded-2xl px-5 py-3 text-white placeholder-white/50 outline-none focus:border-white transition-colors resize-none`}
                            />
                            {formik.touched.bio && formik.errors.bio && (
                                <span className="text-red-400 text-[11px] mt-1 ml-4 block">{formik.errors.bio}</span>
                            )}
                        </div>

                        {/* Phone Number */}
                        <div className="w-full">
                            <input
                                name="phoneNumber"
                                placeholder={t('completeProfile.phoneNumber')}
                                {...formik.getFieldProps('phoneNumber')}
                                className={`w-full bg-black/20 border ${formik.touched.phoneNumber && formik.errors.phoneNumber ? 'border-red-500' : 'border-white/20'} rounded-2xl px-5 py-3 text-white placeholder-white/50 outline-none focus:border-white transition-colors`}
                            />
                            {formik.touched.phoneNumber && formik.errors.phoneNumber && (
                                <span className="text-red-400 text-[11px] mt-1 ml-4 block">{formik.errors.phoneNumber}</span>
                            )}
                        </div>

                        {/* Country */}
                        <div className="w-full">
                            <input
                                name="country"
                                placeholder={t('completeProfile.country')}
                                {...formik.getFieldProps('country')}
                                className={`w-full bg-black/20 border ${formik.touched.country && formik.errors.country ? 'border-red-500' : 'border-white/20'} rounded-2xl px-5 py-3 text-white placeholder-white/50 outline-none focus:border-white transition-colors`}
                            />
                            {formik.touched.country && formik.errors.country && (
                                <span className="text-red-400 text-[11px] mt-1 ml-4 block">{formik.errors.country}</span>
                            )}
                        </div>

                        {/* Gender */}
                        <div className="w-full relative">
                            <select
                                name="gender"
                                {...formik.getFieldProps('gender')}
                                className={`w-full bg-black/20 border ${formik.touched.gender && formik.errors.gender ? 'border-red-500' : 'border-white/20'} rounded-2xl px-5 py-3 text-white outline-none focus:border-white transition-colors appearance-none cursor-pointer`}
                            >
                                <option value="" className="bg-[#1a1a1a] text-white/50">{t('completeProfile.gender')}</option>
                                <option value="FEMALE" className="bg-[#1a1a1a]">{t('completeProfile.female')}</option>
                                <option value="MALE" className="bg-[#1a1a1a]">{t('completeProfile.male')}</option>
                            </select>
                            <i className="fa-solid fa-chevron-down absolute right-5 top-1/2 -translate-y-1/2 text-white/50 pointer-events-none text-xs"></i>
                            {formik.touched.gender && formik.errors.gender && (
                                <span className="text-red-400 text-[11px] mt-1 ml-4 block">{formik.errors.gender}</span>
                            )}
                        </div>

                        {/* Prefer Languages */}
                        <div className="w-full relative">
                            <select
                                name="preferredLanguage"
                                {...formik.getFieldProps('preferredLanguage')}
                                className={`w-full bg-black/20 border ${formik.touched.preferredLanguage && formik.errors.preferredLanguage ? 'border-red-500' : 'border-white/20'} rounded-2xl px-5 py-3 text-white outline-none focus:border-white transition-colors appearance-none cursor-pointer`}
                            >
                                <option value="" className="bg-[#1a1a1a] text-white/50">{t('completeProfile.preferLanguages')}</option>
                                <option value="AR" className="bg-[#1a1a1a]">{t('completeProfile.arabic')}</option>
                                <option value="EN" className="bg-[#1a1a1a]">{t('completeProfile.english')}</option>
                            </select>
                            <i className="fa-solid fa-chevron-down absolute right-5 top-1/2 -translate-y-1/2 text-white/50 pointer-events-none text-xs"></i>
                            {formik.touched.preferredLanguage && formik.errors.preferredLanguage && (
                                <span className="text-red-400 text-[11px] mt-1 ml-4 block">{formik.errors.preferredLanguage}</span>
                            )}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full bg-[#425473] hover:bg-[#34445E] hover:scale-[1.02] text-[#F5E6D3] font-semibold rounded-2xl py-3 mt-4 transition-all duration-300 shadow-lg border border-white/10 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <i className="fa-solid fa-spinner animate-spin"></i>
                            ) : t('completeProfile.saveContinue')}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
