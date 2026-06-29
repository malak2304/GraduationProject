import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import API_BASE_URL from '../../apiConfig';
import bgImg from '../../assets/signuplogin_bg.jpeg';

const translations = {
    EN: {
        back: "Back",
        skip: "Skip",
        title: "What do you love to explore?",
        subtitle: "Tell us what excites you about Egypt",
        save: "Save & Continue"
    },
    AR: {
        back: "رجوع",
        skip: "تخطي",
        title: "ماذا تحب أن تستكشف؟",
        subtitle: "أخبرنا بما يثير حماسك في مصر",
        save: "حفظ ومتابعة"
    }
};

export default function Interests() {
    const navigate = useNavigate();
    const [categories, setCategories] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');
    const lang = localStorage.getItem('lang') || 'EN';
    const t = translations[lang === 'AR' ? 'AR' : 'EN'];
    const isRtl = lang === 'AR';

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const token = localStorage.getItem('token');
                const response = await axios.get(`${API_BASE_URL}/api/v1/categories`, {
                    headers: {
                        'ngrok-skip-browser-warning': 'true',
                        'Authorization': `Bearer ${token}`,
                        'Accept-Language': lang.toLowerCase()
                    }
                });
                // Assuming the response data contains an array of categories
                const data = response.data?.data || response.data || [];
                setCategories(data);
            } catch (err) {
                console.error('Failed to fetch categories:', err);
                setError('Failed to load categories.');
                
                // Fallback dummy data just in case API fails during testing
                setCategories([
                    { id: 1, name: 'Historical & Archaeological' },
                    { id: 2, name: 'Religious' },
                    { id: 3, name: 'Entertainment' },
                    { id: 4, name: 'Nature' }
                ]);
            } finally {
                setIsLoading(false);
            }
        };

        fetchCategories();
    }, []);

    const toggleSelection = (id) => {
        setSelectedIds(prev => 
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const handleSave = async () => {
        if (selectedIds.length === 0) {
            // Optional: You could show an error here if they must select at least one
            navigate('/home');
            return;
        }

        setIsSaving(true);
        setError('');
        
        try {
            const token = localStorage.getItem('token');
            await axios.post(`${API_BASE_URL}/api/v1/users/preferences`, selectedIds, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'ngrok-skip-browser-warning': 'true'
                }
            });
            console.log('Preferences saved successfully!');
            navigate('/home');
        } catch (err) {
            console.error('Failed to save preferences:', err);
            setError('Failed to save preferences. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const getIconForCategory = (name) => {
        if (!name) return 'fa-solid fa-star';
        const lowerName = name.toLowerCase();
        if (lowerName.includes('historic') || lowerName.includes('archaeolog') || lowerName.includes('تاريخ')) return 'fa-solid fa-building-columns';
        if (lowerName.includes('religio') || lowerName.includes('دين')) return 'fa-solid fa-place-of-worship';
        if (lowerName.includes('entertain') || lowerName.includes('ترفيه')) return 'fa-solid fa-wand-magic-sparkles';
        if (lowerName.includes('nature') || lowerName.includes('طبيع')) return 'fa-solid fa-tree';
        return 'fa-solid fa-star'; // default icon
    };

    return (
        <div className="min-h-screen w-full relative flex flex-col items-center justify-start overflow-hidden bg-black" dir={isRtl ? 'rtl' : 'ltr'}>
            {/* Background */}
            <div className="absolute inset-0 z-0">
                <img
                    src={bgImg}
                    alt="Background"
                    className="w-full h-full object-cover blur-[2px] scale-110 opacity-50"
                />
                <div className="absolute inset-0 bg-black/30"></div>
            </div>

            {/* Top Navigation */}
            <div className="z-10 w-full flex justify-between items-center px-6 py-6 absolute top-0 left-0">
                <button 
                    onClick={() => navigate(-1)} 
                    className="text-white text-lg font-medium hover:text-white/70 transition-colors"
                >
                    {t.back}
                </button>
                <button 
                    onClick={() => navigate('/home')} 
                    className="text-white text-lg font-medium hover:text-white/70 transition-colors"
                >
                    {t.skip}
                </button>
            </div>

            {/* Main Content */}
            <div className="z-10 flex flex-col items-center w-full px-6 mt-32 max-w-2xl">
                
                {/* Headers */}
                <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 text-center tracking-wide">
                    {t.title}
                </h1>
                <p className="text-lg md:text-xl text-white/90 mb-12 text-center">
                    {t.subtitle}
                </p>

                {/* Categories List */}
                <div className="w-full max-w-lg flex flex-col gap-4 mb-12">
                    {isLoading ? (
                        <div className="flex justify-center items-center py-10">
                            <i className="fa-solid fa-spinner animate-spin text-white text-3xl"></i>
                        </div>
                    ) : error && categories.length === 0 ? (
                        <div className="text-red-400 text-center">{error}</div>
                    ) : (
                        categories.map((category, index) => {
                            // Extract name and id robustly
                            let catName = category?.name || category?.title || category?.categoryName || category?.nameAr || category?.nameEn || (typeof category === 'string' ? category : 'Unknown Category');
                            
                            // Frontend fallback translation if backend returns Arabic while English is selected
                            if (lang === 'EN') {
                                if (catName.includes('تاريخ') || catName.includes('أثر')) catName = 'Historical & Archaeological';
                                else if (catName.includes('دين')) catName = 'Religious';
                                else if (catName.includes('طبيع')) catName = 'Nature';
                                else if (catName.includes('ترفيه')) catName = 'Entertainment';
                            }

                            const catId = category?.id || category?._id || category?.categoryId || (typeof category === 'string' ? category : index);
                            
                            const isSelected = selectedIds.includes(catId);
                            return (
                                <div
                                    key={catId}
                                    onClick={() => toggleSelection(catId)}
                                    className={`w-full flex items-center gap-4 px-6 py-4 rounded-3xl cursor-pointer transition-all duration-300 border backdrop-blur-sm ${
                                        isSelected 
                                        ? 'bg-white/20 border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]' 
                                        : 'bg-black/30 border-white/30 hover:bg-black/40'
                                    }`}
                                >
                                    <i className={`${getIconForCategory(catName)} text-white text-xl w-6 text-center`}></i>
                                    <span className="text-white text-lg font-medium">{catName}</span>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Save Button */}
                <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="w-full max-w-xs bg-gradient-to-r from-[#4B698B] to-[#2F5585] hover:scale-[1.02] active:scale-[0.98] text-white font-semibold rounded-full py-3.5 transition-all duration-300 shadow-[0_10px_30px_rgba(47,85,133,0.3)] border border-white/10 disabled:opacity-50 flex justify-center items-center gap-2"
                >
                    {isSaving ? (
                        <>
                            <i className="fa-solid fa-spinner animate-spin"></i>
                            {lang === 'AR' ? 'جاري الحفظ...' : 'Saving...'}
                        </>
                    ) : (
                        t.save
                    )}
                </button>
            </div>
        </div>
    );
}
