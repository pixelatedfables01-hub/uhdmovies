'use client';

import {
  Search,
  ChevronDown,
  Star,
  LogOut,
  User as UserIcon,
  TrendingUp,
  Menu,
  X,
  Home,
  Crown,
  Sparkles,
  Compass,
  Film,
  Tv,
  Bookmark,
  ArrowUpLeft,
  ArrowRight,
  Layers,
} from "lucide-react";
import { ViewState, MediaItem } from "../types";
import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { auth, signOutUser } from "../firebase";
import { useWatchlist } from "../services/watchlist";
import { useTranslation } from "react-i18next";

interface NavbarProps {
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
  onLoginClick: () => void;
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  isAdmin?: boolean;
  user?: any;
}

export default function Navbar({
  currentView,
  setCurrentView,
  onLoginClick,
  onSelectMedia,
  customMedia = [],
  isAdmin = false,
  user = null,
}: NavbarProps) {
  const { t, i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [apiResults, setApiResults] = useState<MediaItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [isMobileNavVisible, setIsMobileNavVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      if (currentScrollY > lastScrollY && currentScrollY > 100) {
        setIsMobileNavVisible(false);
      } else {
        setIsMobileNavVisible(true);
      }
      
      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  // Trending dummy data for empty state
  const trendingSearches = [
    "Inception",
    "Breaking Bad",
    "Avengers",
    "Stranger Things",
  ];

  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const getCountryCode = (lang: string) => {
    if (!lang) return "US";
    if (lang.includes("-")) return lang.split("-")[1].toUpperCase();
    if (lang.toLowerCase() === "en") return "US";
    if (lang.toLowerCase() === "si") return "LK";
    return lang.toUpperCase();
  };
  const [country, setCountry] = useState("US");
  useEffect(() => {
    if (i18n.language) {
      setCountry(getCountryCode(i18n.language));
    }
  }, [i18n.language]);
  const [isLanguageDropdownOpen, setIsLanguageDropdownOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  const languages = [
    { code: "US", name: "English (US)" },
    { code: "GB", name: "English (UK)" },
    { code: "DE", name: "Deutsch" },
    { code: "FR", name: "Français" },
    { code: "ES", name: "Español" },
    { code: "IT", name: "Italiano" },
    { code: "PT", name: "Português" },
    { code: "NL", name: "Nederlands" },
    { code: "SE", name: "Svenska" },
    { code: "LK", name: "සිංහල" }, // Kept for the admin/creator
  ];

  useEffect(() => {
    const handleClickOutsideLang = (event: MouseEvent) => {
      if (
        langRef.current &&
        !langRef.current.contains(event.target as Node)
      ) {
        setIsLanguageDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutsideLang);
    return () => document.removeEventListener("mousedown", handleClickOutsideLang);
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("recentSearches");
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch (e) {
        // ignore JSON parse error
      }
    }
  }, []);

  const router = useRouter();

  const handleSearchCommit = (query: string) => {
    if (!query.trim()) return;
    const q = query.trim();
    const updatedSearches = [q, ...recentSearches.filter((s) => s !== q)].slice(
      0,
      5,
    );
    setRecentSearches(updatedSearches);
    localStorage.setItem("recentSearches", JSON.stringify(updatedSearches));
    setIsSearchOpen(false);
    setIsMobileSearchOpen(false);
    router.push(`/discover?q=${encodeURIComponent(q)}`);
  };

  // Real-time movie title suggestions computed synchronously on every keystroke
  const titleSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !customMedia || customMedia.length === 0) return [];

    const matches = customMedia.filter((item) => item.title && item.title.toLowerCase().includes(q));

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
  }, [searchQuery, customMedia]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (q.length >= 1) {
      setIsSearching(true);
      try {
        if (customMedia && customMedia.length > 0) {
          const filteredResults = customMedia.filter((item) => item.title && item.title.toLowerCase().includes(q));
          
          filteredResults.sort((a, b) => {
            const aTitle = a.title.toLowerCase();
            const bTitle = b.title.toLowerCase();
            
            const aStarts = aTitle.startsWith(q);
            const bStarts = bTitle.startsWith(q);
            
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;
            
            const aRating = parseFloat(String(a.rating || 0)) || 0;
            const bRating = parseFloat(String(b.rating || 0)) || 0;
            return bRating - aRating || aTitle.localeCompare(bTitle);
          });
          
          setApiResults(filteredResults.slice(0, 10));
        } else {
          setApiResults([]);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsSearching(false);
      }
    } else {
      setApiResults([]);
    }
  }, [debouncedQuery, customMedia]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  useEffect(() => {
    if (selectedIndex >= 0) {
      const el = document.getElementById(`search-sug-${selectedIndex}`);
      if (el) {
        el.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const searchResults = apiResults;

  const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const HighlightMatch = ({
    text,
    highlight,
  }: {
    text: string;
    highlight: string;
  }) => {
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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { count: watchlistCount } = useWatchlist(user);

  const navItems: { label: string; view: ViewState; badge?: number }[] = [
    { label: t("nav.home", "Home"), view: "home" },
    { label: t("nav.discover", "Discover"), view: "discover" },
    { label: t("nav.movies", "Movies"), view: "movies" },
    { label: t("nav.tv_series", "TV Series"), view: "tv-series" },
    { label: t("nav.collections", "Collections"), view: "collections" },
    { label: t("nav.watchlist", "My List"), view: "watchlist", badge: watchlistCount },
  ];

  if (isAdmin) {
    navItems.push({ label: t("nav.admin", "Admin"), view: "admin" });
  }

  return (
    <>
      <nav className="flex items-center justify-between px-3 md:px-6 py-4 bg-[#111111]/40 backdrop-blur-xl sticky top-0 z-40 border-b border-white/10 gap-2 lg:gap-4 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
      <div className="flex items-center gap-3 lg:gap-6 xl:gap-12 w-[110px] sm:w-auto">
        <div
          className="flex items-center gap-0 sm:gap-1 cursor-pointer shrink-0"
          onClick={() => setCurrentView("home")}
        >
          <span className="text-red-600 font-black text-lg sm:text-xl md:text-2xl tracking-tighter">
            Movie
          </span>
          <span className="text-white font-black text-lg sm:text-xl md:text-2xl tracking-tighter">
            Zen
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-4 xl:gap-8 overflow-hidden">
          {navItems.map((item) => (
            <button
              key={item.view}
              onClick={() => setCurrentView(item.view)}
              className={`relative font-medium transition-colors hover:text-white whitespace-nowrap shrink-0 overflow-hidden group flex items-center gap-1.5 py-1 ${
                currentView === item.view ? "text-white font-bold" : "text-gray-400"
              }`}
            >
              {item.view === "watchlist" && (
                <Bookmark className={`w-3.5 h-3.5 transition-colors ${currentView === "watchlist" ? "text-red-500 fill-red-500" : "text-gray-400 group-hover:text-white"}`} />
              )}
              <span>{item.label}</span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-[18px] text-center shadow-sm shadow-red-900/50">
                  {item.badge}
                </span>
              )}
              <span className={`absolute bottom-0 left-0 w-full h-[2px] bg-red-600 transition-transform duration-300 origin-left ${currentView === item.view ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 justify-end">
        <button
          className="md:hidden text-gray-400 hover:text-white shrink-0 hover:bg-[#222222] p-1.5 rounded-md transition-colors"
          onClick={() => setIsMobileSearchOpen(true)}
        >
          <Search className="w-5 h-5" />
        </button>



        <div className="relative hidden md:flex shrink-0" ref={searchRef}>
          <div
            className={`flex items-center bg-[#1a1a1a] rounded-full px-2 sm:px-3 py-1.5 border focus-within:border-gray-500 transition-colors ${isSearchOpen && searchQuery ? "border-gray-500" : "border-[#2a2a2a]"}`}
          >
            <input
              type="text"
              placeholder={t("nav.search", "Search...")}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (
                    selectedIndex >= 0 &&
                    selectedIndex < titleSuggestions.length
                  ) {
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
                  setSelectedIndex((prev) =>
                    Math.min(prev + 1, titleSuggestions.length - 1),
                  );
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSelectedIndex((prev) => Math.max(prev - 1, -1));
                } else if (e.key === "Escape") {
                  setIsSearchOpen(false);
                }
              }}
              onFocus={() => setIsSearchOpen(true)}
              className="bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none w-24 lg:w-32 xl:w-48 placeholder:text-sm"
            />
            {isSearching && (
              <div className="mx-1 shrink-0">
                <div className="w-4 h-4 border-2 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            <button
              onClick={() => handleSearchCommit(searchQuery)}
              className="bg-red-700 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5 rounded-full ml-1 transition-colors hidden sm:block shrink-0"
            >
              Search
            </button>
            <button
              onClick={() => handleSearchCommit(searchQuery)}
              className="sm:hidden text-gray-400 hover:text-white mr-1 shrink-0"
            >
              <Search className="w-4 h-4 ml-1" />
            </button>
          </div>

          {isSearchOpen && (
            <div className="absolute top-full right-0 sm:right-auto sm:left-0 mt-2 w-[340px] sm:w-[540px] max-w-[calc(100vw-24px)] md:max-w-[90vw] bg-[#161618] border border-[#2e2e32] rounded-2xl shadow-2xl overflow-hidden z-50">
              <div className="p-4 max-h-[75vh] overflow-y-auto custom-scrollbar" id="search-results-container">
                {searchQuery.trim().length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {/* Autocomplete Title Suggestions Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-[#2a2a2a]">
                      <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
                        <Sparkles className="w-3.5 h-3.5 text-red-500" />
                        <span>Movie Title Suggestions</span>
                      </div>
                      {titleSuggestions.length > 0 && (
                        <span className="text-[10px] text-gray-500 font-medium">
                          {titleSuggestions.length} suggestions • Use ↑↓ to navigate
                        </span>
                      )}
                    </div>

                    {titleSuggestions.length > 0 ? (
                      <>
                        {/* Real-time title suggestions list */}
                        <div className="flex flex-col gap-1 max-h-56 overflow-y-auto custom-scrollbar">
                          {titleSuggestions.map((item, index) => {
                            const isSelected = selectedIndex === index;
                            return (
                              <div
                                key={`sug-${item.id}`}
                                id={`search-sug-${index}`}
                                className={`group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-all ${
                                  isSelected
                                    ? "bg-red-600/20 text-white border-l-4 border-red-500 pl-2.5"
                                    : "hover:bg-[#222222] text-gray-300 hover:text-white"
                                }`}
                                onClick={() => {
                                  handleSearchCommit(item.title);
                                  onSelectMedia(item);
                                  setIsSearchOpen(false);
                                  setSearchQuery("");
                                }}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#222222] shrink-0 text-gray-400 group-hover:text-red-500 group-hover:bg-red-500/10 transition-colors">
                                    {item.type === "MOVIE" ? <Film className="w-3.5 h-3.5" /> : <Tv className="w-3.5 h-3.5" />}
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
                                        <span className="flex items-center gap-0.5 text-yellow-500 font-semibold">
                                          <Star className="w-2.5 h-2.5 fill-yellow-500" />
                                          {item.rating}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  title="Fill title into search box"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSearchQuery(item.title);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white shrink-0 ml-2 transition-colors"
                                >
                                  <ArrowUpLeft className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Top Matches Visual Cards */}
                        <div className="pt-2.5 border-t border-[#2a2a2a]">
                          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
                            Quick Poster Previews
                          </span>
                          <div className="grid grid-cols-3 gap-2.5">
                            {titleSuggestions.slice(0, 3).map((item) => (
                              <div
                                key={`thumb-${item.id}`}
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
                                    src={item.imageUrl}
                                    alt={item.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                  <div className="absolute top-1 left-1 bg-[#1a1a1a]/95 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-0.5 font-bold border border-[#2a2a2a]">
                                    <Star className="w-2 h-2 fill-yellow-500 text-yellow-500" />
                                    {item.rating}
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-white truncate group-hover:text-red-400">
                                  {item.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* See all results action */}
                        <button
                          onClick={() => handleSearchCommit(searchQuery)}
                          className="w-full py-2.5 px-3 bg-[#222222] hover:bg-red-600 hover:text-white text-gray-300 text-xs font-bold rounded-xl flex items-center justify-between transition-all mt-1"
                        >
                          <span>See all results for &ldquo;{searchQuery}&rdquo;</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center py-6 text-gray-400 text-sm">
                        <p className="mb-2">No movie titles match &ldquo;{searchQuery}&rdquo;</p>
                        <button
                          onClick={() => handleSearchCommit(searchQuery)}
                          className="text-xs text-red-500 hover:text-red-400 underline font-semibold"
                        >
                          Search everywhere on Discover &rarr;
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                   <div className="flex gap-6 relative">
                    {recentSearches.length > 0 && (
                      <div className="flex-1 flex flex-col gap-2 border-r border-[#2a2a2a] pr-4">
                        <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                          {t("nav.recent_searches", "Recent Searches")}
                        </h3>
                        {recentSearches.map((query, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-3 px-3 py-2 hover:bg-[#222222] rounded-lg cursor-pointer text-sm text-white transition-colors"
                            onClick={() => setSearchQuery(query)}
                          >
                            <Search className="w-4 h-4 text-gray-500" />
                            {query}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex-1 flex flex-col gap-2 pl-2">
                      <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-red-600" /> {t("nav.trending_searches", "Trending in")} {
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
                          onClick={() => setSearchQuery(query)}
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

        <div className="relative shrink-0" ref={langRef}>
          <div 
            className="flex items-center bg-[#1a1a1a] hover:bg-[#2a2a2a] border border-[#2a2a2a] pl-2 pr-1 py-1.5 rounded-md cursor-pointer transition-colors focus-within:border-gray-500"
            onClick={() => setIsLanguageDropdownOpen(!isLanguageDropdownOpen)}
          >
            <img
              src={`https://flagcdn.com/w40/${country.toLowerCase()}.png`}
              width="24"
              alt={country}
              className="rounded-sm mr-1 object-contain"
            />
            <ChevronDown className="w-4 h-4 text-gray-400" />
          </div>

          {isLanguageDropdownOpen && (
            <div className="absolute top-full right-0 mt-2 w-48 bg-[#1a1a1a] border border-[#2a2a2a] rounded-md shadow-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 max-h-64 overflow-y-auto custom-scrollbar">
              {languages.map((lang) => (
                <div
                  key={lang.code}
                  className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${country === lang.code ? 'bg-[#5c2d3a] hover:bg-[#6c3544]' : 'hover:bg-[#222222]'}`}
                  onClick={() => {
                    setCountry(lang.code);
                    i18n.changeLanguage(lang.code);
                    setIsLanguageDropdownOpen(false);
                  }}
                >
                  <img
                    src={`https://flagcdn.com/w40/${lang.code.toLowerCase()}.png`}
                    width="24"
                    alt={lang.code}
                    className="rounded-sm object-contain"
                  />
                  <span className="text-white text-sm">{lang.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-3 ml-1 md:ml-2">
            <button
              onClick={() => setCurrentView("watchlist")}
              className={`p-1.5 sm:px-3 sm:py-1.5 rounded-lg border transition-all flex items-center gap-2 text-xs font-bold ${
                currentView === "watchlist"
                  ? "bg-red-700/80 border-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.4)]"
                  : "bg-[#181818] hover:bg-[#252525] border-white/10 text-gray-300 hover:text-white"
              }`}
              title="My Watchlist"
            >
              <Bookmark className="w-4 h-4 text-red-500 fill-red-500/30" />
              <span className="hidden sm:inline">My List</span>
              {watchlistCount > 0 && (
                <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-extrabold">
                  {watchlistCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 text-sm text-gray-300">
              {user.user_metadata?.avatar_url ? (
                <img
                  src={user.user_metadata.avatar_url}
                  alt="User"
                  className="w-8 h-8 rounded-full border border-[#2a2a2a]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#222222] border border-[#2a2a2a] flex items-center justify-center">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
              <span className="max-w-[70px] md:max-w-[100px] truncate hidden md:inline">
                {user.user_metadata?.full_name || user.user_metadata?.display_name || user.email?.split("@")[0]}
              </span>
            </div>
            <button
              onClick={() => signOutUser()}
              className="bg-[#1a1a1a] hover:bg-[#2a2a2a] border border-[#2a2a2a] text-gray-400 hover:text-white p-2 rounded-md transition-colors"
              title={t("nav.sign_out", "Sign Out")}
            >
              <LogOut className="w-4 h-4 md:w-5 md:h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentView("watchlist")}
              className={`p-1.5 sm:px-3 sm:py-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-xs font-semibold ${
                currentView === "watchlist"
                  ? "bg-red-700/80 border-red-500 text-white"
                  : "bg-[#181818] hover:bg-[#252525] border-white/10 text-gray-300 hover:text-white"
              }`}
              title="My Watchlist"
            >
              <Bookmark className="w-4 h-4 text-red-500" />
              <span className="hidden sm:inline">My List</span>
              {watchlistCount > 0 && (
                <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-extrabold">
                  {watchlistCount}
                </span>
              )}
            </button>
            <button
              onClick={onLoginClick}
              className="bg-[#1a1a1a] hover:bg-[#2a2a2a] border border-[#2a2a2a] hover:border-[#2a2a2a] hover:shadow-[0_0_15px_rgba(220,38,38,0.4)] text-white px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-base inline-flex font-semibold rounded-md transition-all duration-300 ml-1 whitespace-nowrap shrink-0 hover:scale-105"
            >
              {t("nav.sign_in", "Sign In")}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && createPortal(
        <div className="lg:hidden fixed inset-0 z-[100] flex">
          {/* Overlay background */}
          <div 
             className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity" 
             onClick={() => setIsMobileMenuOpen(false)}
          />
          {/* Sidebar */}
          <div className="relative w-[80%] max-w-[320px] h-full bg-[#1a1a1a] border-r border-[#2a2a2a] flex flex-col animate-in slide-in-from-left shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-[#2a2a2a]/50">
              <div
                className="flex items-center gap-0 sm:gap-1 cursor-pointer shrink-0"
                onClick={() => {
                  setCurrentView("home");
                  setIsMobileMenuOpen(false);
                }}
              >
                <span className="text-red-600 font-black text-xl tracking-tighter">
                  Movie
                </span>
                <span className="text-white font-black text-xl tracking-tighter">
                  Zen
                </span>
              </div>
              <button
                className="text-gray-400 hover:text-white shrink-0"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto py-2">
              {navItems.map((item) => (
                <button
                  key={item.view}
                  onClick={() => {
                    setCurrentView(item.view);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center w-full text-left py-3.5 px-6 font-bold transition-colors text-[15px] ${
                    currentView === item.view
                      ? "text-white bg-[#2a171a] border-l-[3px] border-red-700"
                      : "text-gray-300 hover:text-white border-l-[3px] border-transparent"
                  }`}
                >
                  {item.view === "home" && <Home className="w-5 h-5 mr-3 shrink-0" />}
                  {item.view === "discover" && <Compass className="w-5 h-5 mr-3 shrink-0" />}
                  {item.view === "movies" && <Film className="w-5 h-5 mr-3 shrink-0" />}
                  {item.view === "tv-series" && <Tv className="w-5 h-5 mr-3 shrink-0" />}
                  {item.view === "collections" && <Layers className="w-5 h-5 mr-3 shrink-0" />}
                  {item.view === "watchlist" && <Bookmark className="w-5 h-5 mr-3 text-red-500 fill-red-500/20 shrink-0" />}
                  <span className={["home", "discover", "movies", "tv-series", "collections", "watchlist"].includes(item.view) ? "" : "ml-8"}>
                    {item.label}
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="ml-auto bg-red-600 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}

              <div className="my-3 mx-6 border-t border-[#2a2a2a]/50"></div>

              <button className="flex items-center justify-between w-full text-left py-3.5 px-6 font-bold text-gray-300 hover:text-white transition-colors text-[15px] border-l-[3px] border-transparent">
                <span className="ml-8">{t("nav.genres", "Genres")}</span>
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              <div className="px-6 mt-6 mb-8">
                {user ? (
                   <button 
                     onClick={() => { signOutUser(); setIsMobileMenuOpen(false); }}
                     className="w-full bg-[#222222] hover:bg-[#1a1a1a] text-white py-3 rounded-md font-semibold transition-colors flex items-center justify-center gap-2 text-[15px]"
                   >
                     <LogOut className="w-4 h-4" /> {t("nav.sign_out", "Sign Out")}
                   </button>
                ) : (
                   <button 
                     onClick={() => { onLoginClick(); setIsMobileMenuOpen(false); }}
                     className="w-full bg-[#222222] hover:bg-[#1a1a1a] text-white py-3 rounded-md font-semibold transition-colors text-[15px]"
                   >
                     {t("nav.sign_in", "Sign In")}
                   </button>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Mobile Search Overlay */}
      {isMobileSearchOpen && createPortal(
        <div className="sm:hidden fixed inset-0 z-[110] bg-[#111111] flex flex-col animate-in fade-in zoom-in-95">
          <div className="flex items-center gap-3 p-4 border-b border-[#2a2a2a]">
            <Search className="w-5 h-5 text-gray-400 shrink-0" />
            <input
              type="text"
              autoFocus
              placeholder={t("nav.search", "Search for movies, TV shows...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent text-white placeholder-gray-500 focus:outline-none text-base"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleSearchCommit(searchQuery);
                }
              }}
            />
            {isSearching && (
              <div className="shrink-0 mr-1">
                <div className="w-4 h-4 border-2 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")} 
                className="text-gray-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => {
                setIsMobileSearchOpen(false);
                setSearchQuery("");
              }}
              className="text-red-600 hover:text-red-400 text-sm font-semibold ml-2"
            >
              Cancel
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 max-h-[calc(100svh-65px)] custom-scrollbar">
            {searchQuery.trim().length > 0 ? (
              <div className="flex flex-col gap-4">
                {/* Autocomplete Title Suggestions Header */}
                <div className="flex items-center justify-between pb-2 border-b border-[#2a2a2a]">
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
                    <Sparkles className="w-3.5 h-3.5 text-red-500" />
                    <span>Movie Title Suggestions</span>
                  </div>
                  {titleSuggestions.length > 0 && (
                    <span className="text-[10px] text-gray-500 font-medium">
                      {titleSuggestions.length} found
                    </span>
                  )}
                </div>

                {titleSuggestions.length > 0 ? (
                  <>
                    {/* List of matching titles */}
                    <div className="flex flex-col gap-1.5">
                      {titleSuggestions.map((item) => (
                        <div
                          key={`mob-sug-${item.id}`}
                          className="flex items-center justify-between p-2.5 bg-[#18181b] hover:bg-[#222222] rounded-xl cursor-pointer transition-colors border border-white/5 active:scale-[0.99]"
                          onClick={() => {
                            handleSearchCommit(item.title);
                            onSelectMedia(item);
                            setIsMobileSearchOpen(false);
                            setSearchQuery("");
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#252528] shrink-0 text-red-400">
                              {item.type === "MOVIE" ? <Film className="w-4 h-4" /> : <Tv className="w-4 h-4" />}
                            </div>
                            <div className="truncate min-w-0 flex-1">
                              <span className="text-sm font-semibold text-white truncate block">
                                <HighlightMatch text={item.title} highlight={searchQuery} />
                              </span>
                              <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-0.5">
                                <span className={`px-1.5 py-0.2 rounded font-bold text-[9px] ${item.type === "MOVIE" ? "text-yellow-400 bg-yellow-400/10" : "text-red-400 bg-red-400/10"}`}>
                                  {item.type}
                                </span>
                                {item.year && <span>{item.year}</span>}
                                {item.rating && (
                                  <span className="flex items-center gap-0.5 text-yellow-500 font-semibold">
                                    <Star className="w-2.5 h-2.5 fill-yellow-500" />
                                    {item.rating}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            title="Auto-fill into search"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchQuery(item.title);
                            }}
                            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white shrink-0 ml-2"
                          >
                            <ArrowUpLeft className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Quick Poster Cards */}
                    <div className="pt-2">
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-3">
                        Quick Posters
                      </span>
                      <div className="grid grid-cols-2 gap-3">
                        {titleSuggestions.slice(0, 4).map((item) => (
                          <div
                            key={`mob-poster-${item.id}`}
                            className="group cursor-pointer flex flex-col gap-1.5 p-1.5 rounded-xl bg-[#18181b] border border-white/5"
                            onClick={() => {
                              handleSearchCommit(item.title);
                              onSelectMedia(item);
                              setIsMobileSearchOpen(false);
                              setSearchQuery("");
                            }}
                          >
                            <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#222222]">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute top-1 left-1 bg-[#1a1a1a]/95 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-0.5 font-bold border border-[#2a2a2a]">
                                <Star className="w-2.5 h-2.5 fill-yellow-500 text-yellow-500" />
                                {item.rating}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-white truncate">
                              {item.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* View All Button */}
                    <button
                      onClick={() => handleSearchCommit(searchQuery)}
                      className="w-full py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 text-sm shadow-lg shadow-red-600/30 transition-all mt-2"
                    >
                      <span>See all results for &ldquo;{searchQuery}&rdquo;</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-400 text-sm">
                    <p className="mb-2">No movie titles match &ldquo;{searchQuery}&rdquo;</p>
                    <button
                      onClick={() => handleSearchCommit(searchQuery)}
                      className="text-sm text-red-500 underline font-semibold"
                    >
                      Search everywhere &rarr;
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-8">
                {recentSearches.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">
                      {t("nav.recent_searches", "Recent Searches")}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((query, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 px-4 py-2 bg-[#1a1a1a] border border-[#2a2a2a] hover:border-gray-500 hover:bg-[#222222] rounded-full cursor-pointer text-sm text-white transition-colors"
                          onClick={() => setSearchQuery(query)}
                        >
                          <Search className="w-3.5 h-3.5 text-gray-500" />
                          {query}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="flex flex-col gap-3">
                  <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-red-600" /> {t("nav.trending_searches", "Trending in")} {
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
                  <div className="flex flex-wrap gap-2">
                    {trendingSearches.map((query, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 px-4 py-2 bg-[#222222] text-gray-300 hover:text-white hover:bg-[#222222] rounded-full cursor-pointer text-sm transition-colors"
                        onClick={() => setSearchQuery(query)}
                      >
                        {query}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </nav>

    {/* Mobile Bottom Navigation Bar */}
    <div 
      className={`lg:hidden fixed bottom-4 left-4 right-4 bg-[#111111]/40 backdrop-blur-xl border border-white/10 rounded-full z-40 px-4 py-2 flex items-center justify-between shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-transform duration-300 ${isMobileNavVisible ? 'translate-y-0' : 'translate-y-[150%]'}`}
    >
      <button 
        onClick={() => setCurrentView('home')} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 ${currentView === 'home' ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <Home className={`w-6 h-6 ${currentView === 'home' ? 'mb-1 stroke-[2.5]' : 'stroke-2'}`} />
        {currentView === 'home' && <span className="text-[11px] font-bold tracking-wider">Home</span>}
      </button>
      
      <button 
        onClick={() => setCurrentView('discover')} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 ${currentView === 'discover' ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <Compass className={`w-6 h-6 ${currentView === 'discover' ? 'mb-1 stroke-[2.5]' : 'stroke-2'}`} />
        {currentView === 'discover' && <span className="text-[11px] font-bold tracking-wider">Discover</span>}
      </button>
      
      <button 
        onClick={() => setCurrentView('movies')} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 ${currentView === 'movies' ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <Film className={`w-6 h-6 ${currentView === 'movies' ? 'mb-1 stroke-[2.5]' : 'stroke-2'}`} />
        {currentView === 'movies' && <span className="text-[11px] font-bold tracking-wider">Movies</span>}
      </button>
      
      <button 
        onClick={() => setCurrentView('tv-series')} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 ${currentView === 'tv-series' ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <Tv className={`w-6 h-6 ${currentView === 'tv-series' ? 'mb-1 stroke-[2.5]' : 'stroke-2'}`} />
        {currentView === 'tv-series' && <span className="text-[11px] font-bold tracking-wider">TV</span>}
      </button>

      <button 
        onClick={() => setCurrentView('watchlist')} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 relative ${currentView === 'watchlist' ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <div className="relative">
          <Bookmark className={`w-6 h-6 ${currentView === 'watchlist' ? 'mb-1 stroke-[2.5] fill-red-600/30' : 'stroke-2'}`} />
          {watchlistCount > 0 && (
            <span className="absolute -top-1 -right-2 bg-red-600 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
              {watchlistCount}
            </span>
          )}
        </div>
        {currentView === 'watchlist' && <span className="text-[11px] font-bold tracking-wider">My List</span>}
      </button>
      
      <button 
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
        className={`flex flex-col items-center justify-center p-2 transition-colors w-16 ${isMobileMenuOpen ? 'text-red-600' : 'text-gray-400 hover:text-white'}`}
      >
        <Menu className={`w-6 h-6 ${isMobileMenuOpen ? 'stroke-[2.5]' : 'stroke-2'}`} />
      </button>
    </div>
  </>
  );
}
