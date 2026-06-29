import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="bg-gradient-to-b from-[#5c3626] to-[#2d4157] text-white py-[46px] px-[82px] overflow-hidden">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

        {/* About Sawah */}
        <div className="lg:col-span-1">
          <h3 className="font-bold text-lg mb-4">{t('footer.aboutTitle')}</h3>
          <p className="text-sm leading-6 mb-6 opacity-90">
            {t('footer.aboutText')}
          </p>
          <div className="flex gap-3">
            <a href="#" className="w-8 h-8 flex items-center justify-center bg-white text-[#4B698B] rounded hover:bg-gray-100 transition">
              <i className="fab fa-facebook-f"></i>
            </a>
            <a href="#" className="w-8 h-8 flex items-center justify-center bg-white text-[#4B698B] rounded hover:bg-gray-100 transition">
              <i className="fab fa-instagram"></i>
            </a>
            <a href="#" className="w-8 h-8 flex items-center justify-center bg-white text-[#4B698B] rounded hover:bg-gray-100 transition">
              <i className="fab fa-twitter"></i>
            </a>
            <a href="#" className="w-8 h-8 flex items-center justify-center bg-white text-[#4B698B] rounded hover:bg-gray-100 transition">
              <i className="fab fa-linkedin-in"></i>
            </a>
          </div>
        </div>

        {/* Explore */}
        <div>
          <h3 className="font-bold text-lg mb-4">{t('footer.explore')}</h3>
          <ul className="space-y-3 text-sm opacity-90">
            <li><Link to="/home" className="hover:underline">{t('footer.home')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.scan')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.discoverPlaces')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.nearbyLocations')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.favouritePlaces')}</Link></li>
          </ul>
        </div>

        {/* Support */}
        <div>
          <h3 className="font-bold text-lg mb-4">{t('footer.support')}</h3>
          <ul className="space-y-3 text-sm opacity-90">
            <li><Link to="#" className="hover:underline">{t('footer.contactUs')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.privacyPolicy')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.termsCondition')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.faq')}</Link></li>
          </ul>
        </div>

        {/* Community */}
        <div>
          <h3 className="font-bold text-lg mb-4">{t('footer.community')}</h3>
          <ul className="space-y-3 text-sm opacity-90">
            <li><Link to="#" className="hover:underline">{t('footer.reviews')}</Link></li>
            <li><Link to="#" className="hover:underline">{t('footer.favourite')}</Link></li>
          </ul>
        </div>

      </div>

      <div className="max-w-7xl mx-auto mt-12 text-center text-sm font-medium opacity-90">
        <p>{t('footer.copyright')}</p>
      </div>
    </footer>
  );
}
