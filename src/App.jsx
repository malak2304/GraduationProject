
import { useState, useEffect } from 'react'; // ⬅️ ضفنا useEffect
import { useTranslation } from 'react-i18next';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Login from './pages/Login/Login';
import Signup from './pages/Signup/Signup';
import ForgotPassword from './pages/ForgotPassword/ForgotPassword';
import Home from './pages/Home/Home';
import Profile from './pages/Profile/Profile';
import EditProfile from './pages/EditProfile/EditProfile';
import AccSecurity from './pages/Acc&Security/Acc&Security';
import ChangePassword from './pages/ChangePassword/ChangePassword';
import SignUpRoleSelection from './pages/SignUpRoleSelection/SignUpRoleSelection';
import CompleteProfile from './pages/CompleteProfile/CompleteProfile';
import ProviderCompleteProfile from './pages/ProviderCompleteProfile/ProviderCompleteProfile';
import SelectService from './pages/SelectService/SelectService';
import ProviderVerification from './pages/ProviderVerification/ProviderVerification';
import ApplicationStatus from './pages/ApplicationStatus/ApplicationStatus';
import Interests from './pages/Interests/Interests';
import TourPreferences from './pages/TourPreferences/TourPreferences';
import Chatbot from './pages/Chatbot/Chatbot';
import AppLanguage from './pages/AppLanguage/AppLanguage';
import HelpSupport from './pages/HelpSupport/HelpSupport';
import Category from './pages/Category/Category';
import PlaceDetails from './pages/PlaceDetails/PlaceDetails';
import History from './pages/History/History';
import GovernorateSearch from './pages/GovernorateSearch/GovernorateSearch';
import Favorites from './pages/Favorites/Favorites';
import Explore from './pages/Explore/Explore';
import PopularPlaces from './pages/PopularPlaces/PopularPlaces';
import Map from './pages/Map/Map';
import Requests from './pages/Requests/Requests';
import Issues from './pages/Issues/Issues';
import Notifications from './pages/Notifications/Notifications';
import AdminDashboard from './pages/Admin/AdminDashboard';
import AdminRoute from './pages/Admin/AdminRoute';
import Layout from './components/Layout/Layout';
import ProviderLayout from './components/Layout/ProviderLayout';
import ProviderHome from './pages/Provider/ProviderHome';
import ProviderRequests from './pages/Provider/ProviderRequests';
import ProviderRequestDetails from './pages/Provider/ProviderRequestDetails';
import ProviderEarnings from './pages/Provider/ProviderEarnings';
import ProviderProfile from './pages/Provider/ProviderProfile';
import ProviderEditProfile from './pages/Provider/ProviderEditProfile';
import splash from './assets/splash.jpeg';
import logo from './assets/logo.png';
import './App.css';

// --- Routing Configuration ---
const router = createBrowserRouter([
  // Standalone Routes (No Navbar)
  {
    path: "/",
    element: <Login />,
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/signup",
    element: <Signup />,
  },
  {
    path: "/signup-role",
    element: <SignUpRoleSelection />,
  },
  {
    path: "/select-service",
    element: <SelectService />,
  },
  {
    path: "/provider-verification",
    element: <ProviderVerification />,
  },
  {
    path: "/application-status",
    element: <ApplicationStatus />,
  },
  {
    path: "/complete-profile",
    element: <CompleteProfile />,
  },
  {
    path: "/provider-complete-profile",
    element: <ProviderCompleteProfile />,
  },
  {
    path: "/interests",
    element: <Interests />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
  },
  {
    path: "/explore",
    element: <Explore />,
  },
  {
    path: "/admin",
    element: <AdminRoute><AdminDashboard /></AdminRoute>,
  },
  // Routes wrapped in Layout (Includes Navbar)
  {
    element: <Layout />, 
    children: [
      { path: "/home", element: <Home /> },
      { path: "/popular", element: <PopularPlaces /> },
      { path: "/map", element: <Map /> },
      { path: "/profile", element: <Profile /> },
      { path: "/edit-profile", element: <EditProfile /> },
      { path: "/tour-preferences", element: <TourPreferences /> },
      { path: "/account-security", element: <AccSecurity /> },
      { path: "/change-password", element: <ChangePassword /> },
      { path: "/chatbot", element: <Chatbot /> },
      { path: "/app-language", element: <AppLanguage /> },
      { path: "/help-support", element: <HelpSupport /> },
      { path: "/category/:categoryId", element: <Category /> },
      { path: "/place/:placeId", element: <PlaceDetails /> },
      { path: "/history", element: <History /> },
      { path: "/requests", element: <Requests /> },
      { path: "/issues", element: <Issues /> },
      { path: "/notifications", element: <Notifications /> },
      { path: "/governorate/:name", element: <GovernorateSearch /> },
      { path: "/favourites", element: <Favorites /> },
    ],
  },
  // Service-provider routes (separate navbar/layout)
  {
    element: <ProviderLayout />,
    children: [
      { path: "/provider", element: <ProviderHome /> },
      { path: "/provider/home", element: <ProviderHome /> },
      { path: "/provider/requests", element: <ProviderRequests /> },
      { path: "/provider/requests/:id", element: <ProviderRequestDetails /> },
      { path: "/provider/earnings", element: <ProviderEarnings /> },
      { path: "/provider/profile", element: <ProviderProfile /> },
      { path: "/provider/edit-profile", element: <ProviderEditProfile /> },
      { path: "/provider/notifications", element: <Notifications /> },
    ],
  },
]);

function App() {
  const { i18n } = useTranslation();

  /* ── Keep the page scrollbar on the left for Arabic across every page. ── */
  useEffect(() => {
    const isAr = (i18n.language || '').toLowerCase().startsWith('ar');
    document.documentElement.style.direction = isAr ? 'rtl' : '';
  }, [i18n.language]);

  const [showSplash, setShowSplash] = useState(() => {
    const path = window.location.pathname;
    return path === '/' || path === '/login';
  });
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    if (showSplash) {
      // Start fading after 1s
      const fadeTimer = setTimeout(() => {
        setIsFading(true);
      }, 1500);

      // Remove component after fade duration (500ms)
      const removeTimer = setTimeout(() => {
        setShowSplash(false);
      }, 2000);

      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(removeTimer);
      };
    }
  }, [showSplash]);

  return (
    <>
      {/* Main App Content (Always rendered behind splash) */}
      <RouterProvider router={router} />

      {/* Splash Screen Overlay */}
      {showSplash && (
        <div className={`fixed inset-0 w-full h-full z-[100] flex items-center justify-center bg-[#0c0d12] overflow-hidden transition-all duration-1000 ease-in-out ${isFading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100'}`}>
          {/* Blurred Background */}
          <div className="absolute inset-0 w-full h-full">
            <img 
              src={splash}  
              alt="Background" 
              className="w-full h-full object-cover blur-md scale-110 opacity-60"
            />
          </div>
          
          {/* Centered Logo */}
          <div className="relative z-10 transition-transform duration-1000 ease-in-out">
            <img 
              src={logo} 
              alt="Sawah Logo" 
              className={`h-96 object-contain transition-all duration-1000 ${isFading ? 'scale-110 blur-sm' : 'scale-100'}`} 
            />
          </div>
        </div>
      )}
    </>
  );
}

export default App;


