import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import editprofile_bg from '../../assets/editprofile.jpg';
import AuthImage from '../../components/AuthImage/AuthImage';

export default function EditProfile() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');
    const fileInputRef = useRef(null);
    const [serverError, setServerError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);
    const originalValues = useRef(null);

    /* ── Move the page scrollbar to the left in Arabic. ── */
    useEffect(() => {
        if (!isRTL) return;
        const prev = document.documentElement.style.direction;
        document.documentElement.style.direction = 'rtl';
        return () => { document.documentElement.style.direction = prev; };
    }, [isRTL]);

    // Auto-clear success message after 5 seconds
    useEffect(() => {
        if (successMessage) {
            const timer = setTimeout(() => setSuccessMessage(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [successMessage]);

    useEffect(() => {
        const fetchUserData = async () => {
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

                console.log('User data fetched for edit:', response.data);
                const user = response.data.data || response.data;

                if (user) {
                    // Robust name mapping
                    const fName = user.firstName || user.first_name || '';
                    const lName = user.lastName || user.last_name || '';
                    const fullNameFromApi = user.name || user.fullName || user.full_name || '';
                    
                    let finalFullName = fullNameFromApi;
                    if (!finalFullName) {
                        finalFullName = `${fName} ${lName}`.trim();
                    }

                    // Handle Image URL - check for common keys and prefix if relative
                    const rawImage = user.profilePictureUrl || user.image || user.imageUrl || user.profileImage || user.photo;
                    console.log('Raw image value from API:', rawImage);
                    
                    let finalImageUrl = rawImage;
                    if (rawImage && !rawImage.startsWith('http')) {
                        finalImageUrl = `${API_BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
                        console.log('Prefixed image URL:', finalImageUrl);
                    }
                    
                    formik.setValues({
                        fullName: finalFullName,
                        email: user.email || '',
                        country: user.country || '',
                        phoneNumber: user.phoneNumber || '',
                        gender: user.gender ? user.gender.toUpperCase() : '',
                        image: null,
                    });
                    originalValues.current = {
                        fullName: finalFullName,
                        email: user.email || '',
                        country: user.country || '',
                        phoneNumber: user.phoneNumber || '',
                        gender: user.gender ? user.gender.toUpperCase() : '',
                    };
                    setPreviewImage(finalImageUrl);
                }
 else {
                    setServerError('Received empty user data from server.');
                }
            } catch (error) {
                console.error('Error fetching user data:', error);
                setServerError(error.response?.data?.message || 'Could not load user data. Please try again.');
            } finally {
                setIsLoading(false);
            }
        };
        fetchUserData();
    }, []);

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            fullName: '',
            email: '',
            country: '',
            phoneNumber: '',
            gender: '',
            image: null,
        },
        validationSchema: Yup.object({
            fullName: Yup.string().required(t('editProfile.nameRequired')),
            email: Yup.string().email(t('editProfile.invalidEmail')).required(t('editProfile.emailRequired')),
        }),
        onSubmit: async (values) => {
            console.log('Submitting values:', values);
            setServerError('');
            setSuccessMessage('');

            // Don't submit if nothing changed
            const hasChanges = !originalValues.current || 
                values.fullName !== originalValues.current.fullName ||
                values.email !== originalValues.current.email ||
                values.country !== originalValues.current.country ||
                values.phoneNumber !== originalValues.current.phoneNumber ||
                values.gender !== originalValues.current.gender ||
                values.image;

            if (!hasChanges) {
                setSuccessMessage(t('editProfile.noChanges'));
                return;
            }

            setIsSubmitting(true);
            try {
                const token = localStorage.getItem('token');
                const userDto = {
                    name: values.fullName,
                    email: values.email,
                    country: values.country || "",
                    phoneNumber: values.phoneNumber || "",
                    gender: values.gender || "",
                };

                const formData = new FormData();
                formData.append('updateUserDto', new Blob([JSON.stringify(userDto)], { type: 'application/json' }));
                
                if (values.image) {
                    formData.append('image', values.image);
                }

                const response = await axios.put(`${API_BASE_URL}/api/v1/users/me`, formData, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'ngrok-skip-browser-warning': 'true',
                    },
                });
                
                console.log('Update successful:', response.data);
                setServerError('');

                // Keep the cached name/picture used elsewhere (e.g. Home) in sync.
                const updatedUser = response.data?.data || response.data;
                const updatedName = updatedUser?.firstName || updatedUser?.name || values.fullName;
                if (updatedName) localStorage.setItem('firstName', String(updatedName).split(' ')[0]);

                const updatedRawImage =
                    updatedUser?.profilePictureUrl || updatedUser?.image || updatedUser?.imageUrl ||
                    updatedUser?.profileImage || updatedUser?.photo || '';
                if (updatedRawImage) {
                    const fullImage = updatedRawImage.startsWith('http')
                        ? updatedRawImage
                        : `${API_BASE_URL}${updatedRawImage.startsWith('/') ? '' : '/'}${updatedRawImage}`;
                    localStorage.setItem('profilePicture', fullImage);
                }

                const backendMessage = response.data?.message || response.data?.data?.message || t('editProfile.updateSuccess');
                setSuccessMessage(backendMessage);
            } catch (error) {
                console.error('Update error:', error);
                const errorData = error.response?.data;
                console.log('Server Error Data:', errorData);
                
                // Construct a detailed error message for the UI
                let detailedMessage = t('editProfile.updateFailed');
                if (errorData) {
                    if (typeof errorData === 'string') {
                        detailedMessage = errorData;
                    } else {
                        detailedMessage = errorData.message || errorData.error || 'Invalid input data';
                        
                        // Map field-specific errors from server (e.g., errorData.data.name)
                        if (errorData.data && typeof errorData.data === 'object') {
                            const fieldErrors = {};
                            if (errorData.data.name) fieldErrors.fullName = errorData.data.name;
                            if (errorData.data.email) fieldErrors.email = errorData.data.email;
                            if (errorData.data.country) fieldErrors.country = errorData.data.country;
                            if (errorData.data.phoneNumber) fieldErrors.phoneNumber = errorData.data.phoneNumber;
                            if (errorData.data.gender) fieldErrors.gender = errorData.data.gender;
                            
                            formik.setErrors(fieldErrors);
                        }
                    }
                }
                setServerError(detailedMessage);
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
                    className="w-full h-full object-cover blur-[2px] scale-110 opacity-40"
                />
            </div>

            <div className={`z-10 w-full max-w-4xl pt-10 pb-20 px-6 ${isRTL ? 'mr-[132px]' : 'ml-[132px]'}`}>
                {/* Header */}
                <div className="flex items-center gap-6 mb-12">
                    <button
                        onClick={() => navigate('/profile')}
                        className="text-white text-3xl hover:scale-110 transition-transform"
                    >
                        <i className={`fa-solid ${isRTL ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
                    </button>
                    <h1 className="text-3xl font-medium text-white tracking-wide">{t('editProfile.title')}</h1>
                </div>

                {/* Profile Pic Edit */}
                <div className="flex flex-col items-center mb-16">
                    <div className="relative w-32 h-32">
                        <div className="w-full h-full rounded-full overflow-hidden border-2 border-[#4B698B] shadow-[0_0_30px_rgba(75,105,139,0.3)] bg-white/5">
                            <AuthImage
                                src={previewImage}
                                alt="Preview"
                                className="w-full h-full object-cover"
                                placeholder={(
                                    <div className="w-full h-full flex items-center justify-center">
                                        <i className="fa-solid fa-user text-5xl text-white/10"></i>
                                    </div>
                                )}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="absolute bottom-1 right-1 bg-[#4B698B] w-9 h-9 rounded-full flex items-center justify-center border-2 border-black/50 hover:bg-[#2F5585] transition-all shadow-xl"
                        >
                            <i className="fa-solid fa-camera text-white text-xs"></i>
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            hidden
                            accept="image/*"
                            onChange={handleImageChange}
                        />
                    </div>
                </div>

                {/* Form */}
                <form onSubmit={formik.handleSubmit} className="flex flex-col gap-8 items-center w-full">
                    {successMessage && (
                        <div className="w-full max-w-2xl bg-green-500/20 border border-green-500/50 text-green-100 text-sm py-3 px-6 rounded-full text-center animate-in fade-in slide-in-from-top-4 duration-500">
                            {successMessage}
                        </div>
                    )}

                    <div className="w-full max-w-2xl flex flex-col gap-7">
                        {/* Name Section */}
                        <div className="flex flex-col gap-2">
                            <label className="text-white text-sm font-semibold ml-2 uppercase tracking-widest opacity-80">{t('editProfile.name')}</label>
                            <input
                                name="fullName"
                                placeholder={t('editProfile.fullNamePlaceholder')}
                                {...formik.getFieldProps('fullName')}
                                className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border ${formik.touched.fullName && formik.errors.fullName ? 'border-red-500' : 'border-[#4B698B]/50'} rounded-full px-6 py-4 text-white placeholder-white/20 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md`}
                            />
                            {formik.touched.fullName && formik.errors.fullName && (
                                <span className="text-red-400 text-xs ml-4">{formik.errors.fullName}</span>
                            )}
                        </div>

                        {/* Email */}
                        <div className="flex flex-col gap-2">
                            <label className="text-white text-sm font-semibold ml-2 uppercase tracking-widest opacity-80">{t('editProfile.email')}</label>
                            <input
                                name="email"
                                type="email"
                                placeholder={t('editProfile.emailPlaceholder')}
                                {...formik.getFieldProps('email')}
                                className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border ${formik.touched.email && formik.errors.email ? 'border-red-500' : 'border-[#4B698B]/50'} rounded-full px-6 py-4 text-white placeholder-white/20 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md`}
                            />
                            {formik.touched.email && formik.errors.email && (
                                <span className="text-red-400 text-xs ml-4">{formik.errors.email}</span>
                            )}
                        </div>

                        {/* Country */}
                        <div className="flex flex-col gap-2">
                            <label className="text-white text-sm font-semibold ml-2 uppercase tracking-widest opacity-80">{t('editProfile.country')}</label>
                            <div className="relative group">
                                <input
                                    name="country"
                                    placeholder={t('editProfile.countryPlaceholder')}
                                    {...formik.getFieldProps('country')}
                                    className={`w-full bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border border-[#4B698B]/50 rounded-full px-6 py-4 ${isRTL ? 'pl-12' : 'pr-12'} text-white placeholder-white/20 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md`}
                                />
                                <i className={`fa-solid fa-location-dot absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-white/60 group-focus-within:text-white transition-colors`}></i>
                            </div>
                        </div>

                        {/* Phone Number */}
                        <div className="flex flex-col gap-2">
                            <label className="text-white text-sm font-semibold ml-2 uppercase tracking-widest opacity-80">{t('editProfile.phoneNumber')}</label>
                            <div className="relative group">
                                <input
                                    name="phoneNumber"
                                    placeholder="+20 000 000 000"
                                    {...formik.getFieldProps('phoneNumber')}
                                    className="w-full bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 border border-[#4B698B]/50 rounded-full px-16 py-4 text-white placeholder-white/20 outline-none focus:border-[#4B698B] transition-all backdrop-blur-md"
                                />
                                <div className={`absolute ${isRTL ? 'right-6 border-l pl-3 ml-3' : 'left-6 border-r pr-3 mr-3'} top-1/2 -translate-y-1/2 flex items-center gap-2 border-white/10`}>
                                    <i className="fa-solid fa-flag text-white/60"></i>
                                </div>
                            </div>
                        </div>

                        {/* Gender */}
                        <div className="flex flex-col gap-2">
                            <label className="text-white text-sm font-semibold ml-2 uppercase tracking-widest opacity-80">{t('editProfile.gender')}</label>
                            <div className="relative">
                                <select
                                    name="gender"
                                    {...formik.getFieldProps('gender')}
                                    className="w-full bg-gradient-to-b from-[#965C3F]/20 via-[#706265]/20 to-[#4B698B]/20 border border-[#4B698B]/50 rounded-full px-6 py-4 text-white outline-none focus:border-[#4B698B] transition-all backdrop-blur-md appearance-none cursor-pointer"
                                >
                                    <option value="" className="bg-[#1a1a1a] text-white/30">{t('editProfile.selectGender')}</option>
                                    <option value="MALE" className="bg-[#1a1a1a]">{t('editProfile.male')}</option>
                                    <option value="FEMALE" className="bg-[#1a1a1a]">{t('editProfile.female')}</option>
                                </select>
                                <i className={`fa-solid fa-chevron-down absolute ${isRTL ? 'left-6' : 'right-6'} top-1/2 -translate-y-1/2 text-[#4B698B] pointer-events-none`}></i>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col items-center gap-4 w-full">

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full max-w-[280px] h-14 bg-gradient-to-r from-[#4B698B] to-[#2F5585] text-white font-bold text-lg rounded-full transition-all duration-300 shadow-[0_10px_30px_rgba(47,85,133,0.3)] hover:scale-105 active:scale-95 flex items-center justify-center disabled:opacity-50"
                        >
                            {isSubmitting ? (
                                <i className="fa-solid fa-spinner animate-spin"></i>
                            ) : t('editProfile.saveChanges')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
