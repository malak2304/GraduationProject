import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "@fortawesome/fontawesome-free/css/all.min.css"
import './index.css'
import App from './App.jsx'
import '@fontsource-variable/inter';    // login page font
import './i18n'; // Initialize i18n
import axios from 'axios';
import i18n from './i18n';

// Global axios interceptor to append Accept-Language header
axios.interceptors.request.use((config) => {
  const currentLang = i18n.language || 'en';
  // Standardize headers just in case
  config.headers['Accept-Language'] = currentLang;
  return config;
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
