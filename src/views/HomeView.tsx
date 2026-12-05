'use client';

import { ViewState, MediaItem } from '../types';
import { Search, Star, TrendingUp, Film, Tv, Sparkles, ArrowUpLeft, ArrowRight } from 'lucide-react';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import MovieCard from '../components/MovieCard';
import SEO from '../components/SEO';
import { optimizeImageUrl } from '../utils/image';

interface HomeViewProps {
  setCurrentView: (view: ViewState) => void;
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  initialMedia?: MediaItem[];
  hasMore?: boolean;
  loadMore?: () => void;
  loadingMore?: boolean;
}

export default function HomeView({ 
  setCurrentView, 
  onSelectMedia, 
  customMedia,
  initialMedia = [],
}: HomeViewProps) {
  const { t, i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  
  const trendingSearches = [
    "Inception",
    "Breaking Bad",
    "Avengers",
    "Stranger Things",
  ];

  useEffect(() => {
    const stored = localStorage.getItem("recentSearches");
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch {}
    }
  }, []);

  const router = useRouter();

  const handleSearchCommit = (query: string) => {
    if (!query.trim()) return;
    const q = query.trim();
    const updatedSearches = [q, ...recentSearches.filter((s) => s !== q)].slice(0, 5);
    setRecentSearches(updatedSearches);
    localStorage.setItem("recentSearches", JSON.stringify(updatedSearches));
    router.push(`/discover?q=${encodeURIComponent(q)}`);
  };

  const catalog = customMedia && customMedia.length > 0 ? customMedia : initialMedia;

  // Real-time movie title suggestions computed from available catalog
  const titleSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !catalog || catalog.length === 0) return [];

    const matches = catalog.filter((item) => item.title && item.title.toLowerCase().includes(q));

    matches.sort((a, b) => {
      const aTitle = a.title.toLowerCase();
      const bTitle = b.title.toLowerCase();

      const aStarts = aTitle.startsWith(q);
      const bStarts = bTitle.startsWith(q);

      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      const aWord = aTitle.includes(" " + q);
      const bWord = bTitle.includes(" " + q);
      if (aWord && !bWord) return -1;
      if (!aWord && bWord) return 1;

      const aRating = parseFloat(String(a.rating || 0)) || 0;
      const bRating = parseFloat(String(b.rating || 0)) || 0;
      return bRating - aRating || aTitle.localeCompare(bTitle);
    });

    return matches.slice(0, 8);
  }, [searchQuery, catalog]);

  const trendingMedia = useMemo(() => {
    const source = customMedia && customMedia.length > 0 ? customMedia : initialMedia;
    if (!source || source.length === 0) return [];
    return [...source]
      .sort((a, b) => parseFloat(String(b.rating) || '0') - parseFloat(String(a.rating) || '0'))
      .slice(0, 15);
  }, [customMedia, initialMedia]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const HighlightMatch = ({ text, highlight }: { text: string; highlight: string }) => {
    if (!highlight.trim()) return <span>{text}</span>;
    try {
      const regex = new RegExp(`(${escapeRegex(highlight.trim())})`, "gi");
      const parts = text.split(regex);
      return (
        <span>
          {parts.map((part, i) =>
            regex.test(part) ? (
              <span key={i} className="text-red-400 font-extrabold bg-red-950/40 px-0.5 rounded">
                {part}
              </span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </span>
      );
    } catch {
      return <span>{text}</span>;
    }
  };

  return (
    <div className="flex-grow flex flex-col items-center justify-center p-6 md:p-8 bg-[#111111] min-h-[calc(100vh-140px)]">
      <SEO 
        title="Free Movie Streaming Websites | Free Sites to Watch Movies" 
        description="Looking for free movie streaming websites? MovieZen is the best choice among free online movie streaming sites for watching movies in HD without registration. Fast, secure, and updated daily."
        keywords={["free movie streaming websites", "free online movie streaming sites", "free sites to watch movies", "watch movies online", "free movies", "123movies", "fmovies", "yesmovies", "putlocker", "streaming", "moviezen"]}
      />
      <div className="flex items-center gap-1 mb-6 drop-shadow-[0_0_15px_rgba(220,38,38,0.3)] select-none">
        <span className="text-red-500 font-black text-5xl sm:text-6xl tracking-tighter">Movie</span>
        <span className="text-white font-black text-5xl sm:text-6xl tracking-tighter">Zen</span>
      </div>

      <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white mt-2 mb-4 text-center drop-shadow-lg tracking-tight max-w-4xl px-4 leading-tight">
        {t("home.hero_title", "Watch Free Movies & TV Shows Online in HD")}
      </h1>
      <h2 className="text-sm sm:text-base md:text-lg text-gray-300 mb-8 max-w-2xl text-center leading-relaxed px-4">
        {t("home.hero_subtitle", "Stream the latest movies, trending TV series, anime, and top-rated entertainment - updated daily with no signup required.")}
      </h2>

      <div className="flex w-full max-w-3xl gap-4 mb-6 relative group" ref={searchRef}>
        <div className="flex-grow relative">
          <input 
            type="text" 
            aria-label={t("nav.search", "Search for movies, TV shows...")}
            placeholder={t("nav.search", "Search for movies, TV shows...")}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onFocus={() => setIsSearchOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (selectedIndex >= 0 && selectedIndex < titleSuggestions.length) {
                  const item = titleSuggestions[selectedIndex];
                  handleSearchCommit(item.title);
                  onSelectMedia(item);
                  setIsSearchOpen(false);
                  setSearchQuery("");
                } else {
                  handleSearchCommit(searchQuery);
                }
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.min(prev + 1, titleSuggestions.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, -1));
              } else if (e.key === "Escape") {
                setIsSearchOpen(false);
              }
            }}
            className={`w-full bg-[#1a1a1a] shadow-[0_8px_30px_rgb(0,0,0,0.5)] border text-white placeholder-gray-400 rounded-full px-6 py-4 focus:outline-none transition-colors duration-200 ${isSearchOpen && searchQuery ? 'border-gray-500' : 'border-[#2a2a2a] group-hover:border-gray-600'}`}
          />
          
          {isSearchOpen && (
            <div className="absolute top-full left-0 right-0 mt-3 bg-[#161618] border border-[#2e2e32] rounded-2xl shadow-2xl overflow-hidden z-50 text-left">
              <div className="p-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
                {searchQuery.trim().length > 0 ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between pb-2 border-b border-[#2a2a2a]">
                      <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
                        <Sparkles className="w-3.5 h-3.5 text-red-500" aria-hidden="true" />
                        <span>Movie Title Suggestions</span>
                      </div>
                      {titleSuggestions.length > 0 && (
                        <span className="text-[10px] text-gray-400 font-medium">
                          {titleSuggestions.length} suggestions • Use ↑↓ to navigate
                        </span>
                      )}
                    </div>

                    {titleSuggestions.length > 0 ? (
                      <>
                        <div className="flex flex-col gap-1 max-h-56 overflow-y-auto custom-scrollbar">
                          {titleSuggestions.map((item, index) => {
                            const isSelected = selectedIndex === index;
                            return (
                              <div
                                key={`home-sug-${item.id}`}
                                className={`group flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors ${
                                  isSelected
                                    ? "bg-red-600/20 text-white border-l-4 border-red-500 pl-3"
                                    : "hover:bg-[#222222] text-gray-300 hover:text-white"
                                }`}
                                onClick={() => {
                                  handleSearchCommit(item.title);
                                  onSelectMedia(item);
                                  setIsSearchOpen(false);
                                  setSearchQuery("");
                                }}
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#222222] shrink-0 text-gray-400 group-hover:text-red-400 group-hover:bg-red-500/10 transition-colors">
                                    {item.type === "MOVIE" ? <Film className="w-4 h-4" aria-hidden="true" /> : <Tv className="w-4 h-4" aria-hidden="true" />}
                                  </div>
                                  <div className="truncate min-w-0 flex-1">
                                    <span className="text-sm font-semibold truncate block">
                                      <HighlightMatch text={item.title} highlight={searchQuery} />
                                    </span>
                                    <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
                                      <span className={`px-1.5 py-0.2 rounded font-bold text-[9px] ${item.type === "MOVIE" ? "text-yellow-400 bg-yellow-400/10" : "text-red-400 bg-red-400/10"}`}>
                                        {item.type}
                                      </span>
                                      {item.year && <span>{item.year}</span>}
                                      {item.rating && (
                                        <span className="flex items-center gap-0.5 text-yellow-400 font-semibold">
                                          <Star className="w-2.5 h-2.5 fill-yellow-400" aria-hidden="true" />
                                          {item.rating}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  title="Fill title into search box"
                                  aria-label={`Fill ${item.title} into search box`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSearchQuery(item.title);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white shrink-0 ml-2 transition-colors"
                                >
                                  <ArrowUpLeft className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        <div className="pt-2.5 border-t border-[#2a2a2a]">
                          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
                            Quick Poster Previews
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {titleSuggestions.slice(0, 4).map((item) => (
                              <div
                                key={`home-poster-${item.id}`}
                                className="group cursor-pointer flex flex-col gap-1.5 p-1.5 rounded-xl hover:bg-[#222222] transition-colors"
                                onClick={() => {
                                  handleSearchCommit(item.title);
                                  onSelectMedia(item);
                                  setIsSearchOpen(false);
                                  setSearchQuery("");
                                }}
                              >
                                <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#222222]">
                                  <img
                                    src={optimizeImageUrl(item.imageUrl, "thumb")}
                                    alt={item.title}
                                    width={120}
                                    height={180}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                  <div className="absolute top-1 left-1 bg-[#1a1a1a]/95 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-0.5 font-bold border border-[#2a2a2a]">
                                    <Star className="w-2 h-2 fill-yellow-500 text-yellow-500" aria-hidden="true" />
                                    {item.rating}
                                  </div>
                                </div>
                                <span className="text-xs font-semibold text-white truncate group-hover:text-red-400">
                                  {item.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSearchCommit(searchQuery)}
                          className="w-full py-2.5 px-3 bg-[#222222] hover:bg-red-600 hover:text-white text-gray-200 text-xs font-bold rounded-xl flex items-center justify-between transition-colors mt-1"
                        >
                          <span>See all results for &ldquo;{searchQuery}&rdquo;</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center py-6 text-gray-400 text-sm">
                        <p className="mb-2">No movie titles match &ldquo;{searchQuery}&rdquo;</p>
                        <button
                          type="button"
                          onClick={() => handleSearchCommit(searchQuery)}
                          className="text-xs text-red-400 hover:text-red-300 underline font-semibold"
                        >
                          Search everywhere on Discover &rarr;
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-6 relative">
                    {recentSearches.length > 0 && (
                      <div className="sm:flex-1 flex flex-col gap-2 sm:border-r border-[#2a2a2a] sm:pr-4">
                        <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                          {t("nav.recent_searches", "Recent Searches")}
                        </h3>
                        {recentSearches.map((query, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-3 px-3 py-2 hover:bg-[#222222] rounded-lg cursor-pointer text-sm text-white transition-colors"
                            onClick={() => {
                              setSearchQuery(query);
                              setIsSearchOpen(true);
                            }}
                          >
                            <Search className="w-4 h-4 text-gray-400" aria-hidden="true" />
                            {query}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="sm:flex-1 flex flex-col gap-2 pl-2">
                      <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-red-500" aria-hidden="true" /> {t("nav.trending_searches", "Trending in")} {
                          (function() {
                            const code = i18n.language.toUpperCase();
                            const europe = ["GB", "DE", "FR", "ES", "IT", "PT", "NL", "SE"];
                            if (europe.includes(code)) return "Europe";
                            if (code === "US") return "US";
                            if (code === "LK") return "Sri Lanka";
                            try {
                              return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(i18n.language) || code;
                            } catch {
                              return code;
                            }
                          })()
                        }
                      </h3>
                      {trendingSearches.map((query, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2 hover:bg-[#222222] rounded-lg cursor-pointer text-sm text-gray-300 hover:text-white transition-colors"
                          onClick={() => {
                            setSearchQuery(query);
                            setIsSearchOpen(true);
                          }}
                        >
                          {query}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <button 
          type="button"
          onClick={() => handleSearchCommit(searchQuery)}
          className="hidden sm:block bg-[#222222] hover:bg-[#2a2a2a] text-white font-semibold rounded-full px-8 py-4 transition-transform duration-200 hover:scale-[1.03]"
        >
          {t("home.search_button", "Search")}
        </button>
      </div>

      {trendingMedia.length > 0 && (
        <div className="w-full max-w-7xl mx-auto mt-10 mb-8 overflow-hidden pause-marquee min-h-[280px] sm:min-h-[340px] md:min-h-[400px]">
          <div className="flex items-center mb-4 px-2">
            <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2 text-white">
              <TrendingUp className="text-red-500 w-6 h-6" aria-hidden="true" />
              {t("home.trending_now", "Trending Now")}
            </h2>
          </div>
          
          <div className="relative w-full">
            <div className="flex w-max animate-marquee gap-3 md:gap-4 px-2 pb-4">
              {[...trendingMedia, ...trendingMedia].map((media, index) => {
                const isDuplicate = index >= trendingMedia.length;
                return (
                  <div
                    key={`${media.id}-${index}`}
                    className="w-[120px] sm:w-[160px] md:w-[200px] lg:w-[220px] shrink-0"
                    aria-hidden={isDuplicate || undefined}
                    ref={(el) => {
                      if (el) el.inert = isDuplicate;
                    }}
                  >
                    <MovieCard
                      item={media}
                      onClick={() => onSelectMedia(media)}
                      priority={index < 4}
                      isDuplicate={isDuplicate}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <button 
        type="button"
        onClick={() => setCurrentView('discover')}
        className="w-full max-w-3xl bg-red-700/15 hover:bg-red-700/25 text-red-400 border border-red-800/50 hover:border-red-500/60 rounded-lg py-5 flex items-center justify-center gap-3 font-medium transition-colors duration-200 mt-4"
      >
        <span className="border border-red-400/50 rounded p-1">
           <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        </span>
        {t("home.browse_all", "Browse All Content")}
      </button>

    </div>
  );
}
