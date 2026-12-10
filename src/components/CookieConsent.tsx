'use client';

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { X, Check } from "lucide-react";

export default function CookieConsent() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);

  const [preferences, setPreferences] = useState({
    necessary: true,
    analytics: false,
    marketing: false,
  });

  useEffect(() => {
    const hasConsented = localStorage.getItem("cookieConsent");
    
    if (hasConsented) {
      setIsVisible(false);
      return;
    }

    const checkConsentLocation = () => {
      // 1. Browser Timezone check (instant, zero network overhead)
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz && tz.startsWith('Europe/')) {
          setIsVisible(true);
          return;
        }
      } catch {}

      // 2. Fallback to language
      const languages = navigator.languages || [navigator.language];
      const euLocales = ["en-GB", "de", "fr", "es", "it", "pt", "nl", "sv", "da", "fi"];
      const isEULanguage = languages.some((lang) =>
        euLocales.some((eu) => lang.toLowerCase().startsWith(eu))
      );

      if (isEULanguage) {
        setIsVisible(true);
      }
    };

    checkConsentLocation();
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem("cookieConsent", "all");
    setIsVisible(false);
    setShowPreferences(false);
  };

  const handleDeclineAll = () => {
    localStorage.setItem("cookieConsent", "necessary");
    setIsVisible(false);
    setShowPreferences(false);
  };

  const handleSavePreferences = () => {
    localStorage.setItem("cookieConsent", JSON.stringify(preferences));
    setIsVisible(false);
    setShowPreferences(false);
  };

  if (!isVisible && !showPreferences) return null;

  return (
    <>
      {isVisible && !showPreferences && (
        <div className="fixed bottom-0 left-0 right-0 z-[100] bg-[#111111] border-t border-[#2a2a2a] p-4 shadow-2xl">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex-1 text-sm text-gray-300">
              <p>
                {t("cookie.message", "We use cookies to improve your experience, personalize content and ads, and analyze our traffic. By clicking \"Accept\", you agree to the storing of cookies on your device.")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowPreferences(true)}
                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                {t("cookie.manage", "Manage Preferences")}
              </button>
              <button
                type="button"
                onClick={handleDeclineAll}
                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                {t("cookie.decline", "Decline")}
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="px-4 py-2 text-sm font-medium bg-green-700 hover:bg-green-600 text-white rounded-md transition-colors"
              >
                {t("cookie.accept", "Accept")}
              </button>
              <button
                type="button"
                aria-label="Close cookie banner"
                onClick={() => setIsVisible(false)}
                className="p-1 text-gray-300 hover:text-white ml-2"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {showPreferences && (
        <div className="fixed inset-0 z-[110] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-[#2a2a2a] rounded-xl shadow-2xl max-w-md w-full p-6 text-gray-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">{t("cookie.preferences", "Cookie Preferences")}</h2>
              <button
                type="button"
                aria-label="Close cookie preferences"
                onClick={() => setShowPreferences(false)}
                className="text-gray-300 hover:text-white"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            
            <div className="space-y-4 mb-6 text-sm">
              <div className="flex items-start justify-between gap-4 p-3 bg-white/5 rounded-lg border border-white/10">
                <div>
                  <h3 className="font-semibold text-white mb-1">{t("cookie.necessary", "Strictly Necessary")}</h3>
                  <p className="text-gray-400 text-xs">{t("cookie.necessary_desc", "Required for the website to function properly.")}</p>
                </div>
                <div className="text-green-600 whitespace-nowrap flex items-center"><Check className="w-4 h-4 mr-1"/>{t("cookie.active", "Active")}</div>
              </div>

              <div className="flex items-start justify-between gap-4 p-3 border border-white/10 rounded-lg">
                <div>
                  <h3 className="font-semibold text-white mb-1">{t("cookie.analytics", "Analytics")}</h3>
                  <p className="text-gray-400 text-xs">{t("cookie.analytics_desc", "Help us understand how visitors interact with our site.")}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer mt-1">
                  <input type="checkbox" className="sr-only peer" checked={preferences.analytics} onChange={(e) => setPreferences({...preferences, analytics: e.target.checked})} />
                  <div className="w-11 h-6 bg-gray-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#222222]"></div>
                </label>
              </div>

              <div className="flex items-start justify-between gap-4 p-3 border border-white/10 rounded-lg">
                <div>
                  <h3 className="font-semibold text-white mb-1">{t("cookie.marketing", "Marketing")}</h3>
                  <p className="text-gray-400 text-xs">{t("cookie.marketing_desc", "Used to deliver relevant advertisements to you.")}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer mt-1">
                  <input type="checkbox" className="sr-only peer" checked={preferences.marketing} onChange={(e) => setPreferences({...preferences, marketing: e.target.checked})} />
                  <div className="w-11 h-6 bg-gray-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#222222]"></div>
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={handleDeclineAll}
                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white border border-[#444] rounded-md transition-colors w-full sm:w-auto"
              >
                {t("cookie.rejectAll", "Reject All")}
              </button>
              <button
                onClick={handleSavePreferences}
                className="px-4 py-2 text-sm font-medium bg-green-700 hover:bg-green-600 text-white rounded-md transition-colors w-full sm:w-auto"
              >
                {t("cookie.save", "Save Preferences")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
