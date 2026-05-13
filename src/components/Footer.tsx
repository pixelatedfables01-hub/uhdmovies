import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="bg-[#111111] border-t border-[#222222] mt-auto py-12 px-6">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row justify-between gap-12">
        <div className="lg:w-1/2">
          <div className="flex items-center gap-1 mb-6 opacity-30 grayscale pointer-events-none">
            <span className="text-white font-black text-2xl tracking-tighter">RIDO</span>
            <span className="text-white font-black text-2xl tracking-tighter">MOVIES</span>
          </div>
          <p className="text-sm text-gray-400 leading-relaxed mb-4">
            {t("home.description_1", "Watch top-notch movies for free with English subtitles on RidoMovies. RidoMovies is the ultimate destination for free online streaming, offering a vast collection of movies without any registration requirements. Boasting an extensive database and exceptional features, we are confident that RidoMovies is the premier website for free movie streaming that you simply can't afford to miss!")}
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            {t("home.description_2", "Please note that our site does not host any files on its servers; instead, we provide links to media hosted on third-party platforms.")}
          </p>
        </div>

        <div className="flex gap-24 lg:w-1/3 justify-start lg:justify-end">
          <div>
            <h4 className="text-white font-bold tracking-wider text-sm mb-4">{t("footer.channels", "CHANNELS")}</h4>
            <ul className="space-y-3">
              {['Netflix', 'Amazon', 'Disney', 'HBO Max'].map(link => (
                <li key={link}>
                  <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">{link}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold tracking-wider text-sm mb-4">{t("footer.about", "ABOUT")}</h4>
            <ul className="space-y-3">
              <li>
                <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">{t("footer.contact", "Contact")}</a>
              </li>
              <li>
                <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">{t("footer.faq", "FAQ")}</a>
              </li>
              <li>
                <Link to="/dmca" className="text-sm text-gray-400 hover:text-white transition-colors">DMCA</Link>
              </li>
              <li>
                <Link to="/disclaimer" className="text-sm text-gray-400 hover:text-white transition-colors">Disclaimer</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
