import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import logo from '../../assets/logo.png';
import bgImg from '../../assets/signuplogin_bg.jpeg';

export default function ProviderVerification() {
  const navigate = useNavigate();
  const [serviceType, setServiceType] = useState(null);
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [languagesLoading, setLanguagesLoading] = useState(false);

  useEffect(() => {
    const storedService = localStorage.getItem('providerService');
    if (!storedService) {
      navigate('/select-service');
    } else {
      setServiceType(storedService);
    }
  }, [navigate]);

  useEffect(() => {
    if (serviceType === 'TRANSLATOR') {
      const fetchLanguages = async () => {
        setLanguagesLoading(true);
        try {
          const token = localStorage.getItem('token');
          const response = await axios.get(`${API_BASE_URL}/api/v1/languages`, {
            headers: { 
              'Authorization': `Bearer ${token}`,
              'ngrok-skip-browser-warning': 'true' 
            }
          });
          setAvailableLanguages(response.data.data || response.data || []);
        } catch (error) {
          console.error('Error fetching languages', error);
        } finally {
          setLanguagesLoading(false);
        }
      };
      fetchLanguages();
    }
  }, [serviceType]);

  // Dynamic Validation Schema
  const getValidationSchema = () => {
    let schema = {
      nationalId: Yup.string()
        .matches(/^[0-9]{14}$/, 'National ID must be 14 digits')
        .required('National ID is required'),
      frontId: Yup.mixed().required('Front ID image is required'),
      backId: Yup.mixed().required('Back ID image is required'),
      experience: Yup.number().positive().integer().required('Experience is required'),
    };

    if (serviceType === 'GUIDE') {
      schema.ratePerHour = Yup.number().positive().required('Rate per hour is required');
    } else if (serviceType === 'DRIVER') {
      schema.ratePerDay = Yup.number().positive().required('Rate per day is required');
      schema.vehicleType = Yup.string().required('Vehicle type is required');
      schema.vehicleModel = Yup.string().required('Vehicle model is required');
    } else if (serviceType === 'TRANSLATOR') {
      schema.ratePerHour = Yup.number().positive().required('Rate per hour is required');
      // languages custom validation can be added or handled manually
    }

    return Yup.object(schema);
  };

  const formik = useFormik({
    initialValues: {
      nationalId: '',
      frontId: null,
      backId: null,
      experience: '',
      ratePerHour: '',
      ratePerDay: '',
      vehicleType: '',
      vehicleModel: '',
      languages: {} // Dynamic language selection
    },
    enableReinitialize: false, // Prevent wiping out form data on re-render
    validationSchema: getValidationSchema(),
    onSubmit: async (values) => {
      setServerError('');
      setIsLoading(true);

      try {
        const formData = new FormData();
        
        const providerData = {
          serviceCode: serviceType,
          nationalId: values.nationalId,
          experienceYears: Number(values.experience),
          ratePerHour: 0,
          ratePerDay: 0,
          vehicleType: null,
          vehicleModel: null,
          languageRequest: []
        };

        if (serviceType === 'GUIDE') {
          providerData.ratePerHour = Number(values.ratePerHour);
        } else if (serviceType === 'DRIVER') {
          providerData.ratePerDay = Number(values.ratePerDay);
          providerData.vehicleType = values.vehicleType;
          providerData.vehicleModel = values.vehicleModel;
        } else if (serviceType === 'TRANSLATOR') {
          providerData.ratePerHour = Number(values.ratePerHour);
          
          const languageRequest = [];
          Object.entries(values.languages).forEach(([langCode, data]) => {
            if (data.selected && data.level) {
              languageRequest.push({
                languageCode: langCode,
                languageLevel: data.level.toUpperCase()
              });
            }
          });
          providerData.languageRequest = languageRequest;
          
          if (languageRequest.length === 0) {
            setServerError('Please select at least one language and its level');
            setIsLoading(false);
            return;
          }
        }

        // Add provider data as a JSON blob or string depending on backend expected format
        formData.append('provider', new Blob([JSON.stringify(providerData)], { type: 'application/json' }));
        formData.append('nationalIdFrontImage', values.frontId);
        formData.append('nationalIdBackImage', values.backId);

        const token = localStorage.getItem('token');

        const response = await axios.post(
          `${API_BASE_URL}/api/v1/providers/register`,
          formData,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'ngrok-skip-browser-warning': 'true'
            },
          }
        );

        console.log('Provider registration success:', response.data);
        localStorage.setItem('providerStatus', 'PENDING');
        navigate('/provider-complete-profile');

      } catch (error) {
        console.error('Registration error:', error);
        setServerError(error.response?.data?.message || 'Failed to register as provider. Please try again.');
      } finally {
        setIsLoading(false);
      }
    },
  });

  const handleLanguageToggle = (langCode) => {
    const currentLang = formik.values.languages[langCode] || { selected: false, level: '' };
    formik.setFieldValue(`languages.${langCode}`, {
      ...currentLang,
      selected: !currentLang.selected,
      level: currentLang.selected ? '' : currentLang.level // Reset level if deselected
    });
  };

  const handleLevelChange = (langCode, level) => {
    const currentLang = formik.values.languages[langCode] || { selected: true, level: '' };
    formik.setFieldValue(`languages.${langCode}`, {
      ...currentLang,
      level: level
    });
  };

  const handleFileChange = (event, fieldName) => {
    const file = event.currentTarget.files[0];
    formik.setFieldValue(fieldName, file);
  };

  if (!serviceType) return null;

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden bg-black py-10">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img
          src={bgImg}
          alt="Background"
          className="w-full h-full object-cover blur-[2px] scale-110 opacity-70"
        />
        <div className="absolute inset-0 bg-black/40"></div>
      </div>

      <div className="z-10 flex flex-col items-center w-full px-6 max-w-2xl">
        {/* Logo */}
        <div className="mb-2">
            <img src={logo} alt="Sawah Logo" className="h-32 md:h-48 object-contain" />
        </div>
        
        {/* Title */}
        <h1 className="text-xl md:text-2xl font-medium text-white mb-6 tracking-wider">Welcome To Egypt</h1>

        {/* Form Card */}
        <div className="w-full bg-gradient-to-b from-[#965C3F]/40 via-white/10 to-[#4B698B]/40 backdrop-blur-md border border-white/20 rounded-[32px] p-8 shadow-2xl flex flex-col">
          <h2 className="text-xl md:text-2xl font-semibold text-white mb-6 text-center">Verify Your Identity & Create Profile</h2>

          {serverError && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-sm py-2 px-4 rounded-full mb-6 text-center">
              {serverError}
            </div>
          )}

          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-6 w-full">
            
            {/* Service Specific Section */}
            <div className="bg-white/10 border border-white/20 rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 mb-2">
                <i className={`text-white text-xl ${
                  serviceType === 'GUIDE' ? 'fa-regular fa-compass' :
                  serviceType === 'DRIVER' ? 'fa-solid fa-car' :
                  'fa-solid fa-language'
                }`}></i>
                <h3 className="text-white font-semibold text-lg capitalize">
                  {serviceType === 'GUIDE' ? 'Tour Guide' : serviceType === 'DRIVER' ? 'Driver' : 'Translator'}
                </h3>
              </div>

              {/* Driver Specific Fields */}
              {serviceType === 'DRIVER' && (
                <div className="flex flex-col gap-3 mb-2">
                   <select
                      name="vehicleType"
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      value={formik.values.vehicleType}
                      className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white/80 text-sm outline-none focus:border-white transition-colors [&>option]:bg-[#4B698B] [&>option]:text-white"
                    >
                      <option value="" disabled>Vehicle Type</option>
                      <option value="SEDAN">Sedan (4 passengers)</option>
                      <option value="SUV">SUV (6 passengers)</option>
                      <option value="VAN">Van (8 passengers)</option>
                      <option value="MICROBUS">Microbus (12 passengers)</option>
                    </select>
                    {formik.touched.vehicleType && formik.errors.vehicleType && (
                      <span className="text-red-400 text-[10px] ml-2 -mt-2">{formik.errors.vehicleType}</span>
                    )}
                </div>
              )}

              {/* Translator Specific Fields */}
              {serviceType === 'TRANSLATOR' && (
                <div className="flex flex-col gap-3 mb-2">
                   <p className="text-sm text-white/80 mb-1">Languages You Can translate:</p>
                   
                   {languagesLoading ? (
                     <div className="flex justify-center items-center py-4 text-white">
                       <i className="fa-solid fa-spinner animate-spin mr-2"></i> Loading languages...
                     </div>
                   ) : availableLanguages.length === 0 ? (
                     <p className="text-white/60 text-sm">No languages available.</p>
                   ) : (
                     <div className="flex flex-col gap-4">
                       <select
                         className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white/80 text-sm outline-none focus:border-white transition-colors [&>option]:bg-[#4B698B] [&>option]:text-white"
                         onChange={(e) => {
                           const langCode = e.target.value;
                           if (langCode && !formik.values.languages[langCode]?.selected) {
                             handleLanguageToggle(langCode);
                           }
                           e.target.value = ""; // Reset select
                         }}
                         value=""
                       >
                         <option value="" disabled>Select Languages</option>
                         {availableLanguages.map(lang => (
                           <option key={lang.code} value={lang.code} disabled={formik.values.languages[lang.code]?.selected}>
                             {lang.nameEn || lang.name}
                           </option>
                         ))}
                       </select>

                       <div className="flex flex-col gap-3">
                         {Object.entries(formik.values.languages).map(([langCode, data]) => {
                           if (!data.selected) return null;
                           const lang = availableLanguages.find(l => l.code === langCode);
                           return (
                             <div key={langCode} className="flex flex-col gap-2 bg-white/5 border border-white/10 rounded-lg p-3">
                               <div className="flex justify-between items-center">
                                 <span className="text-white text-sm font-medium">{lang?.nameEn || lang?.name || langCode}</span>
                                 <button 
                                   type="button" 
                                   onClick={() => handleLanguageToggle(langCode)}
                                   className="text-white/40 hover:text-red-400 transition-colors"
                                 >
                                   <i className="fa-solid fa-xmark"></i>
                                 </button>
                               </div>
                               
                               <div className="flex items-center gap-4 mt-1">
                                 {['Beginner', 'Intermediate', 'Fluent'].map(level => {
                                   const levelUpper = level.toUpperCase();
                                   return (
                                     <div key={levelUpper} className="flex items-center gap-1.5">
                                       <input 
                                         type="radio" 
                                         name={`level-${langCode}`} 
                                         id={`${langCode}-${levelUpper}`}
                                         checked={data.level === levelUpper}
                                         onChange={() => handleLevelChange(langCode, levelUpper)}
                                         className="w-3 h-3 accent-[#2F5585]"
                                       />
                                       <label htmlFor={`${langCode}-${levelUpper}`} className="text-white/80 text-[10px] cursor-pointer">{level}</label>
                                     </div>
                                   );
                                 })}
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     </div>
                   )}
                </div>
              )}

              {/* Common Experience and Rate row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <label className="text-white/80 text-xs mb-1.5">Experience (Year)</label>
                  <input
                    type="number"
                    name="experience"
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.experience}
                    className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white text-sm outline-none focus:border-white transition-colors"
                  />
                  {formik.touched.experience && formik.errors.experience && (
                    <span className="text-red-400 text-[10px] mt-1">{formik.errors.experience}</span>
                  )}
                </div>

                <div className="flex flex-col">
                  <label className="text-white/80 text-xs mb-1.5">
                    {serviceType === 'DRIVER' ? 'Rate Per Day (EGP)' : 'Rate Per Hour (EGP)'}
                  </label>
                  <input
                    type="number"
                    name={serviceType === 'DRIVER' ? 'ratePerDay' : 'ratePerHour'}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={serviceType === 'DRIVER' ? formik.values.ratePerDay : formik.values.ratePerHour}
                    className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white text-sm outline-none focus:border-white transition-colors"
                  />
                  {serviceType === 'DRIVER' ? (
                    formik.touched.ratePerDay && formik.errors.ratePerDay && <span className="text-red-400 text-[10px] mt-1">{formik.errors.ratePerDay}</span>
                  ) : (
                    formik.touched.ratePerHour && formik.errors.ratePerHour && <span className="text-red-400 text-[10px] mt-1">{formik.errors.ratePerHour}</span>
                  )}
                </div>
              </div>

              {/* Driver Vehicle Model */}
              {serviceType === 'DRIVER' && (
                <div className="flex flex-col mt-2">
                  <label className="text-white/80 text-xs mb-1.5">Vehicle Model</label>
                  <input
                    type="text"
                    name="vehicleModel"
                    placeholder="Toyota Corolla"
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    value={formik.values.vehicleModel}
                    className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white text-sm outline-none focus:border-white transition-colors"
                  />
                  {formik.touched.vehicleModel && formik.errors.vehicleModel && (
                    <span className="text-red-400 text-[10px] mt-1">{formik.errors.vehicleModel}</span>
                  )}
                </div>
              )}
            </div>

            {/* Identity Verification Section */}
            <div className="bg-white/10 border border-white/20 rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 mb-1">
                <i className="fa-solid fa-shield-halved text-white text-lg"></i>
                <h3 className="text-white font-semibold text-md">Identity Verification</h3>
              </div>

              <div className="flex flex-col">
                <label className="text-white/80 text-xs mb-1.5">National ID Number</label>
                <input
                  type="text"
                  name="nationalId"
                  placeholder="14 Digits"
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  value={formik.values.nationalId}
                  className="w-full bg-transparent border border-white/30 rounded-lg px-4 py-2.5 text-white text-sm tracking-widest outline-none focus:border-white transition-colors"
                />
                {formik.touched.nationalId && formik.errors.nationalId && (
                  <span className="text-red-400 text-[10px] mt-1">{formik.errors.nationalId}</span>
                )}
              </div>
            </div>

            {/* ID Uploads */}
            <div className="grid grid-cols-2 gap-4">
              {/* Front ID */}
              <div className="relative h-32 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors group overflow-hidden">
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, 'frontId')}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                {formik.values.frontId ? (
                  <div className="flex flex-col items-center z-0">
                    <i className="fa-solid fa-check text-2xl text-green-400 mb-2"></i>
                    <span className="text-white/90 text-xs font-medium px-2 text-center truncate w-full">{formik.values.frontId.name}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center z-0">
                    <i className="fa-solid fa-arrow-up-from-bracket text-2xl text-white mb-2 group-hover:-translate-y-1 transition-transform"></i>
                    <span className="text-white/90 text-sm font-medium">ID Card (Front Side)</span>
                  </div>
                )}
              </div>
              
              {/* Back ID */}
              <div className="relative h-32 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors group overflow-hidden">
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, 'backId')}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                {formik.values.backId ? (
                  <div className="flex flex-col items-center z-0">
                    <i className="fa-solid fa-check text-2xl text-green-400 mb-2"></i>
                    <span className="text-white/90 text-xs font-medium px-2 text-center truncate w-full">{formik.values.backId.name}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center z-0">
                    <i className="fa-solid fa-arrow-up-from-bracket text-2xl text-white mb-2 group-hover:-translate-y-1 transition-transform"></i>
                    <span className="text-white/90 text-sm font-medium">ID Card (Back Side)</span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-4 w-full">
              {formik.touched.frontId && formik.errors.frontId && (
                <span className="text-red-400 text-[10px] w-1/2 text-center">{formik.errors.frontId}</span>
              )}
              {formik.touched.backId && formik.errors.backId && (
                <span className="text-red-400 text-[10px] w-1/2 text-center">{formik.errors.backId}</span>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full ${isLoading ? 'bg-[#4B698B]/50' : 'bg-[#4B698B] hover:bg-[#3A5270]'} text-white font-medium rounded-xl py-3.5 mt-2 transition-colors shadow-lg`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="fa-solid fa-spinner animate-spin"></i>
                  Processing...
                </span>
              ) : 'Continue'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
