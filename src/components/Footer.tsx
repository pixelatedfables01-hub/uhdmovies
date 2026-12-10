'use client';

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import ObfuscatedEmail from "./ObfuscatedEmail";
import { getBcp47Locale } from "../i18n";

export default function Footer() {
  const { t, i18n } = useTranslation();
  const [currentYear, setCurrentYear] = useState(2026);
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    try {
      setLastUpdated(
        now.toLocaleDateString(getBcp47Locale(i18n.language), {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    } catch {
      setLastUpdated(
        now.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    }
  }, [i18n.language]);

  return (
    <footer className="bg-[#111111] border-t border-[#2a2a2a] mt-auto py-12 px-6 pb-24 lg:pb-12 text-gray-400">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-0.5 mb-6 opacity-90 pointer-events-none">
            <span className="text-green-500 font-black text-2xl tracking-tighter">UHD</span>
            <span className="text-white font-black text-2xl tracking-tighter">Movies</span>
          </div>
          <p className="text-sm leading-relaxed mb-4">
            {t("home.description_1", "Looking for Dual Audio Movies or Multi Audio Movies? Explore titles with multiple language audio options. Depending on the available version, you can find movies featuring Hindi, Tamil, Telugu, Kannada, Malayalam, and English audio tracks. Choose your preferred language when supported by the video player.")}
          </p>
          <p className="text-sm leading-relaxed mb-4">
            {t("home.description_middle", "UHD Movies brings together movie and TV show discovery across multiple languages, genres, and video formats. Whether you are searching for 4K UHD Movies, Dual Audio Movies, Hindi Dubbed Movies, or Multi Audio TV Shows, explore our categories to discover entertainment that matches your interests.")}
          </p>
          <p className="text-sm leading-relaxed text-gray-400 mb-6">
            {t("home.description_2", "Please note that our site does not host any files on its servers; instead, we provide links to media hosted on third-party platforms.")}
          </p>
          
          <div className="flex flex-col gap-2 text-sm text-gray-400">
             <div className="font-semibold text-gray-200">UHDMovies Entertainment Ltd.</div>
             <div className="flex items-center gap-1">Email: <ObfuscatedEmail user="contact" domain="uhdmovie.site" /></div>
             <div className="flex items-center gap-1">Support: <ObfuscatedEmail user="support" domain="uhdmovie.site" /></div>
          </div>
        </div>

        <div>
           <h3 className="text-white font-bold tracking-wider text-sm mb-4">{t("footer.navigation", "NAVIGATION")}</h3>
           <ul className="space-y-3">
             <li>
               <Link href="/movies" className="text-sm hover:text-white transition-colors">{t("nav.movies", "Movies")}</Link>
             </li>
             <li>
               <Link href="/tv-series" className="text-sm hover:text-white transition-colors">{t("nav.tv_series", "TV Shows")}</Link>
             </li>
             <li>
               <Link href="/discover" className="text-sm hover:text-white transition-colors">{t("nav.discover", "Discover")}</Link>
             </li>
             <li>
               <Link href="/collections" className="text-sm hover:text-white transition-colors">{t("nav.collections", "Collections")}</Link>
             </li>
           </ul>
        </div>
        
        <div>
          <h3 className="text-white font-bold tracking-wider text-sm mb-4">{t("footer.popular_genres", "POPULAR GENRES")}</h3>
          <ul className="space-y-3">
            <li>
              <Link href="/discover?q=Action" className="text-sm hover:text-white transition-colors">{t("footer.action_movies", "Action Movies")}</Link>
            </li>
            <li>
              <Link href="/discover?q=Comedy" className="text-sm hover:text-white transition-colors">{t("footer.comedy_shows", "Comedy Shows")}</Link>
            </li>
            <li>
              <Link href="/discover?q=Sci-Fi" className="text-sm hover:text-white transition-colors">{t("footer.scifi_tv", "Sci-Fi TV")}</Link>
            </li>
            <li>
              <Link href="/discover?q=Horror" className="text-sm hover:text-white transition-colors">{t("footer.horror_films", "Horror Films")}</Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-white font-bold tracking-wider text-sm mb-4">{t("footer.about", "COMPANY")}</h3>
          <ul className="space-y-3">
            <li>
              <ObfuscatedEmail user="contact" domain="uhdmovie.site" label={t("footer.contact", "Contact Us")} className="text-sm hover:text-white transition-colors" />
            </li>
            <li>
              <a href="#" className="text-sm hover:text-white transition-colors">{t("footer.faq", "FAQ & Help Center")}</a>
            </li>
            <li>
              <Link href="/dmca" className="text-sm hover:text-white transition-colors">{t("footer.dmca", "DMCA Policy")}</Link>
            </li>
            <li>
              <Link href="/disclaimer" className="text-sm hover:text-white transition-colors">{t("footer.disclaimer", "Legal Disclaimer")}</Link>
            </li>
          </ul>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-[#2a2a2a] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-gray-400">
         <div>&copy; {currentYear} UHDMovies. {t("footer.rights", "All rights reserved.")}</div>
         <div>{t("footer.last_updated", "Site last updated")}: {lastUpdated}</div>
      </div>
    </footer>
  );
}
