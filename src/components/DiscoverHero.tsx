'use client';

import { useState, useEffect, useCallback } from "react";
import { MediaItem } from "../types";
import { ChevronLeft, ChevronRight, Play, Bookmark, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { channelsData } from "../data";
import { motion, AnimatePresence } from "motion/react";
import { useSiteSettings, useAuth } from "../firebase";
import { useWatchlist } from "../services/watchlist";
import { toast } from "react-hot-toast";

interface DiscoverHeroProps {
  items: MediaItem[];
  onSelectMedia?: (item: MediaItem) => void;
  interval?: number;
}

export default function DiscoverHero({
  items,
  onSelectMedia,
  interval = 7000,
}: DiscoverHeroProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const router = useRouter();
  const { settings } = useSiteSettings();
  const { user } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist(user);

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev === items.length - 1 ? 0 : prev + 1));
  }, [items.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev === 0 ? items.length - 1 : prev - 1));
  }, [items.length]);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(nextSlide, interval);
    return () => clearInterval(timer);
  }, [nextSlide, isPaused, interval]);

  if (!items || items.length === 0) return null;

  // Duplicate logos for seamless transition - use twice for 50% shift
  const marqueeLogos = [...channelsData, ...channelsData];

  return (
    <div 
      className="w-full bg-[#111111] overflow-hidden rounded-2xl border border-white/5 flex flex-col mb-12 group shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative aspect-[16/9] sm:aspect-[21/9] lg:aspect-[21/9] min-h-[350px] sm:min-h-[450px] lg:min-h-[500px] w-full overflow-hidden bg-black">
        {items.map((item, index) => {
          const isActive = index === currentIndex;
          return (
            <div
              key={item.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
                isActive ? "opacity-100 z-10" : "opacity-0 z-0"
              }`}
            >
              <div
                className={`w-full h-full transition-transform duration-[15000ms] ease-linear ${isActive ? "scale-110" : "scale-100"}`}
              >
                <img
                  src={item.heroUrl || item.bannerUrl || item.imageUrl}
                  alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
                  className="w-full h-full object-cover lg:object-[center_20%] opacity-70 md:opacity-90"
                  loading={index === 0 ? "eager" : "lazy"}
                />
              </div>

              {/* Sophisticated Gradient Mask */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/40 to-transparent md:bg-gradient-to-r md:from-[#111111] md:via-[#111111]/80 md:via-30% md:to-transparent"></div>
              
              {/* Content with Entry Animations */}
              <div className="absolute inset-y-0 left-0 flex flex-col justify-end xl:justify-center px-6 pb-14 xl:pb-0 sm:px-10 lg:px-16 w-full xl:w-2/3 pointer-events-none">
                <AnimatePresence mode="wait">
                  {isActive && (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, x: -30 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-auto max-w-2xl"
                    >
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="mb-4 lg:mb-6"
                      >
                        <span className="bg-[#222222]/90 text-white text-[10px] font-black px-3 py-1 rounded-sm uppercase tracking-[0.2em] shadow-lg shadow-red-600/20">
                          {item.type === "MOVIE" ? "Featured Movie" : "Series Premiere"}
                        </span>
                      </motion.div>
                      
                      <motion.h2 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3, duration: 0.8 }}
                        className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-3 lg:mb-4 leading-[1.1] tracking-tighter drop-shadow-2xl line-clamp-2"
                      >
                        {item.title}
                      </motion.h2>
                      
                      <motion.p 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="text-gray-300 text-xs sm:text-sm lg:text-base line-clamp-2 md:line-clamp-3 mb-4 lg:mb-6 font-medium leading-relaxed max-w-2xl"
                      >
                        {item.description || "Experience the thrilling and compelling story. This critically acclaimed masterpiece brings unexpected twists, powerful drama, and unforgettable moments."}
                      </motion.p>
                      
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="flex items-center gap-3 text-xs sm:text-sm font-bold text-gray-400 mb-6 lg:mb-8"
                      >
                        <span className="text-white">{item.year || new Date().getFullYear()}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-700"></span>
                        <span className="text-red-600">{item.genres?.[0] || (item.genre ? item.genre.split(',')[0] : "Action")}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-700"></span>
                        <span className="border border-white/20 text-white/60 text-[9px] px-1.5 py-0.5 rounded uppercase font-black">
                          {item.quality || "Ultra HD"}
                        </span>
                      </motion.div>
                      
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 }}
                        className="flex flex-wrap gap-3 sm:gap-4"
                      >
                        <button
                          onClick={() => {
                            if (settings?.adDirectLink) {
                              const newWin = window.open(settings.adDirectLink, '_blank');
                              if (newWin) {
                                newWin.blur();
                                window.focus();
                              }
                            }
                            router.push(`/${item.type === "MOVIE" ? "movie" : "tv"}/${item.slug || item.id}`);
                          }}
                          className="bg-white hover:bg-[#222222] hover:text-white text-black px-6 py-3 rounded-full flex items-center justify-center gap-2 font-black transition-all duration-300 hover:scale-105 active:scale-95 shadow-xl w-full sm:w-auto text-sm"
                        >
                          <Play className="w-4 h-4 fill-current" /> WATCH NOW
                        </button>
                        <button
                          onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              const added = await toggleWatchlist(item);
                              if (added) {
                                toast.success(`Saved "${item.title}" to My List!`, { icon: '🔖' });
                              } else {
                                toast.success(`Removed "${item.title}" from My List`);
                              }
                            } catch (err: any) {
                              toast.error(err.message || "Please sign in to save titles to your personal Watchlist.");
                            }
                          }}
                          className={`border px-6 py-3 rounded-full flex items-center justify-center gap-2 font-bold transition-all duration-300 hover:-translate-y-1 backdrop-blur-md w-full sm:w-auto overflow-hidden group/btn text-sm cursor-pointer ${
                            isInWatchlist(item.id)
                              ? "bg-red-700/80 border-red-500 text-white shadow-lg shadow-red-950/40"
                              : "bg-white/5 hover:bg-white/10 border-white/20 text-white"
                          }`}
                          title={isInWatchlist(item.id) ? "Remove from My List" : "Add to My List"}
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-red-600/0 via-red-600/10 to-red-600/0 translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-700"></div>
                          {isInWatchlist(item.id) ? (
                            <>
                              <Check className="w-4 h-4 text-white stroke-[2.5]" /> IN LIST
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-4 h-4" /> ADD TO LIST
                            </>
                          )}
                        </button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
        
        {/* Navigation Arrows with Glassmorphism */}
        <div className="absolute inset-y-0 left-0 w-20 flex items-center justify-center z-20 pointer-events-none">
          <button
            onClick={prevSlide}
            className="pointer-events-auto w-12 h-12 rounded-full bg-black/20 hover:bg-[#222222]/90 backdrop-blur-md border border-white/10 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 translate-x-[-10px] group-hover:translate-x-0"
          >
            <ChevronLeft className="w-6 h-6 mr-0.5" />
          </button>
        </div>
        <div className="absolute inset-y-0 right-0 w-20 flex items-center justify-center z-20 pointer-events-none">
          <button
            onClick={nextSlide}
            className="pointer-events-auto w-12 h-12 rounded-full bg-black/20 hover:bg-[#222222]/90 backdrop-blur-md border border-white/10 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 translate-x-[10px] group-hover:translate-x-0"
          >
            <ChevronRight className="w-6 h-6 ml-0.5" />
          </button>
        </div>

        {/* Progress Bar Indicators */}
        <div className="absolute bottom-10 right-6 lg:right-16 flex items-end gap-3 z-30">
          {items.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className="group/indicator relative h-8 flex items-end"
            >
              <div className={`h-1 rounded-full transition-all duration-500 ${
                idx === currentIndex ? "w-12 bg-[#222222]" : "w-4 bg-white/20 hover:bg-white/40"
              }`} />
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover/indicator:opacity-100 transition-opacity text-[10px] font-black text-white pointer-events-none">
                0{idx + 1}
              </div>
            </button>
          ))}
        </div>
      </div>
      
      {/* Refined Seamless Provider Line */}
      <div className="bg-black/40 backdrop-blur-xl w-full py-8 flex items-center border-t border-white/5 overflow-hidden whitespace-nowrap relative">
        {/* Subtle Edge Fades */}
        <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-[#111111] to-transparent z-10"></div>
        <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-[#111111] to-transparent z-10"></div>
        
        <motion.div 
          className="flex gap-16 lg:gap-24 px-12 items-center"
          animate={{
            x: ["0%", "-50%"]
          }}
          transition={{
            x: {
              repeat: Infinity,
              repeatType: "loop",
              duration: 40,
              ease: "linear",
            },
          }}
        >
          {marqueeLogos.map((p, idx) => (
            <div key={`${p.name}-${idx}`} className="flex-shrink-0 flex items-center justify-center px-2">
              <div className="relative group flex items-center justify-center min-w-[100px]">
                <img 
                  src={p.logoUrl} 
                  alt={p.name} 
                  className={`relative z-10 h-6 lg:h-8 w-auto object-contain transition-all duration-500 opacity-80 group-hover:opacity-100 group-hover:scale-110 drop-shadow-[0_2px_10px_rgba(255,255,255,0.15)] ${(p as any).invert ? 'brightness-0 invert' : ''}`} 
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement?.querySelector('span')?.classList.remove('hidden');
                  }}
                />
                <span className="hidden relative z-10 text-white/80 font-black text-xl tracking-wider transition-all duration-500 group-hover:text-white group-hover:scale-110">
                  {p.name}
                </span>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
