import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/logo.png';

export default function Navbar() {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isAr = (i18n.language || '').toLowerCase().startsWith('ar');
  // Move the navbar to the right edge on every page when in Arabic.
  const onRight = isAr;
  const sideClasses = onRight
    ? 'right-0 rounded-l-[40px] border-l'
    : 'left-0 rounded-r-[40px] border-r';
  const navItems = [
    { label: t('nav.home'), icon: 'fa-regular fa-house', path: '/home' },
    { label: t('nav.map'), icon: 'fa-regular fa-compass', path: '/map' },
    { label: t('nav.chatbot'), icon: 'fa-solid fa-atom', path: '/chatbot' },
    { label: t('nav.favourite'), icon: 'fa-regular fa-heart', path: '/favourites' },
    { label: t('nav.profile'), icon: 'fa-regular fa-user', path: '/profile' },
  ];

  return (
    <aside
      dir={onRight ? 'rtl' : 'ltr'}
      className={`group fixed ${sideClasses} top-0 h-screen w-[132px] hover:w-[280px] z-40 bg-gradient-to-b from-[#965C3F]/20 via-white/10 to-[#4B698B]/20 backdrop-blur-md transition-all duration-300 flex flex-col pt-10 px-[34px] border-white/10 overflow-y-auto overflow-x-hidden scrollbar-hide`}
    >
      {/* Logo at the top - Only visible on hover */}
      <div className="mb-8 flex justify-center w-full opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <img src={logo} alt="Sawah Logo" className="h-32 object-contain" />
      </div>

      <nav className="flex flex-col gap-6">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || (item.path === '/' && location.pathname === '/home');
          return (
            <NavLink
              key={item.label}
              to={item.path}
              className="flex items-center gap-5 text-xl font-medium text-white transition-all duration-300"
            >
              <div
                className={`flex flex-shrink-0 items-center justify-center w-[64px] h-[64px] transition-all duration-300 rounded-md ${
                  isActive 
                    ? 'bg-white shadow-sm'
                    : 'bg-transparent'
                }`}
              >
                <i className={`${item.icon} text-4xl transition-colors duration-300 ${isActive ? 'text-[#2F5585]' : 'text-white'}`}></i>
              </div>
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap overflow-hidden">
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
