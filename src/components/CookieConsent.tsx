import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

export default function CookieConsent() {
  const { t, i18n } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Determine if we need to show GDP/Cookie consent based on language/region
    // Countries that typically require GDPR: GB, DE, FR, ES, IT, PT, NL, SE
    const euCountries = ["GB", "DE", "FR", "ES", "IT", "PT", "NL", "SE"];
    const currentLang = i18n.language.toUpperCase();
    
    const hasConsented = localStorage.getItem("cookieConsent");
    
    // Show banner if they haven't consented and they are in the EU list (or let's just show it always if they haven't consented and the current region is EU)
    if (!hasConsented && euCountries.includes(currentLang)) {
      setIsVisible(true);
    } else if (!hasConsented && !euCountries.includes(currentLang)) {
      // If we switch away from EU and haven't consented, we can hide it 
      setIsVisible(false);
    } else {
      setIsVisible(false);
    }
  }, [i18n.language]);

  const handleAccept = () => {
    localStorage.setItem("cookieConsent", "true");
    setIsVisible(false);
  };

  const handleDecline = () => {
    // For now, tracking declined as well to not show again
    localStorage.setItem("cookieConsent", "false");
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] bg-[#111] border-t border-[#333] p-4 shadow-2xl">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex-1 text-sm text-gray-300">
          <p>
            {t("cookie.message", "We use cookies to improve your experience, personalize content and ads, and analyze our traffic. By clicking \"Accept\", you agree to the storing of cookies on your device.")}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleDecline}
            className="px-4 py-2 text-sm font-medium text-gray-400 hover:text-white transition-colors"
          >
            {t("cookie.decline", "Decline")}
          </button>
          <button
            onClick={handleAccept}
            className="px-4 py-2 text-sm font-medium bg-red-700 hover:bg-red-600 text-white rounded-md transition-colors"
          >
            {t("cookie.accept", "Accept")}
          </button>
          <button
            onClick={() => setIsVisible(false)}
            className="p-1 text-gray-400 hover:text-white ml-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
