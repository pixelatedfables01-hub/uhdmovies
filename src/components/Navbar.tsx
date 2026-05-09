import {
  Search,
  ChevronDown,
  Star,
  LogOut,
  User as UserIcon,
  TrendingUp,
  Menu,
  X,
} from "lucide-react";
import { ViewState, MediaItem } from "../types";
import { useState, useMemo, useEffect, useRef } from "react";
import { User } from "firebase/auth";
import { auth } from "../firebase";

interface NavbarProps {
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
  onLoginClick: () => void;
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  isAdmin?: boolean;
  user?: User | null;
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
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [apiResults, setApiResults] = useState<MediaItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Trending dummy data for empty state
  const trendingSearches = [
    "Inception",
    "Breaking Bad",
    "Avengers",
    "Stranger Things",
  ];

  const [country, setCountry] = useState("US");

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

  const handleSearchCommit = (query: string) => {
    if (!query.trim()) return;
    const q = query.trim();
    const updatedSearches = [q, ...recentSearches.filter((s) => s !== q)].slice(
      0,
      5,
    );
    setRecentSearches(updatedSearches);
    localStorage.setItem("recentSearches", JSON.stringify(updatedSearches));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (debouncedQuery.trim().length >= 3) {
      setIsSearching(true);
      fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
        .then((res) => res.json())
        .then((data) => {
          setApiResults(data.results || []);
        })
        .catch(console.error)
        .finally(() => setIsSearching(false));
    } else {
      setApiResults([]);
    }
  }, [debouncedQuery]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  useEffect(() => {
    if (selectedIndex >= 0) {
      const el = document.getElementById(`search-result-${selectedIndex}`);
      if (el) {
        el.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const searchResults = apiResults;

  const HighlightMatch = ({
    text,
    highlight,
  }: {
    text: string;
    highlight: string;
  }) => {
    if (!highlight.trim() || highlight.length < 3) return <span>{text}</span>;
    const regex = new RegExp(`(${highlight})`, "gi");
    const parts = text.split(regex);
    return (
      <span>
        {parts.map((part, i) =>
          regex.test(part) ? (
            <span key={i} className="text-red-500 bg-red-500/10 rounded px-0.5">
              {part}
            </span>
          ) : (
            <span key={i}>{part}</span>
          ),
        )}
      </span>
    );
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

  const navItems: { label: string; view: ViewState }[] = [
    { label: "Home", view: "home" },
    { label: "Discover", view: "discover" },
    { label: "Movies", view: "movies" },
    { label: "TV Series", view: "tv-series" },
    { label: "Channels", view: "channels" },
  ];

  if (isAdmin) {
    navItems.push({ label: "Admin", view: "admin" });
  }

  return (
    <nav className="flex items-center justify-between px-3 md:px-6 py-4 bg-[#111111]/90 backdrop-blur-md sticky top-0 z-40 border-b border-[#222222] gap-4">
      <div className="flex items-center gap-3 lg:gap-6 xl:gap-12">
        <button
          className="lg:hidden text-white shrink-0"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>

        <div
          className="flex items-center gap-1 cursor-pointer shrink-0"
          onClick={() => setCurrentView("home")}
        >
          <span className="text-red-600 font-black text-xl md:text-2xl tracking-tighter">
            RIDO
          </span>
          <span className="text-white font-black text-xl md:text-2xl tracking-tighter hidden sm:block">
            MOVIES
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-4 xl:gap-8 overflow-hidden">
          {navItems.map((item) => (
            <button
              key={item.view}
              onClick={() => setCurrentView(item.view)}
              className={`font-medium transition-colors hover:text-white whitespace-nowrap shrink-0 ${
                currentView === item.view ? "text-white" : "text-gray-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 justify-end">
        <div className="flex relative" ref={searchRef}>
          <div
            className={`flex items-center bg-[#1a1a1a] rounded-full px-2 sm:px-4 py-1.5 sm:py-2 border focus-within:border-gray-500 transition-colors ${isSearchOpen && searchQuery ? "border-gray-500" : "border-[#2a2a2a]"}`}
          >
            <input
              type="text"
              placeholder="Movie, Series..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (
                    selectedIndex >= 0 &&
                    selectedIndex < searchResults.length
                  ) {
                    const item = searchResults[selectedIndex];
                    handleSearchCommit(searchQuery);
                    onSelectMedia(item);
                    setIsSearchOpen(false);
                    setSearchQuery("");
                  } else {
                    handleSearchCommit(searchQuery);
                  }
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setSelectedIndex((prev) =>
                    Math.min(prev + 1, searchResults.length - 1),
                  );
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSelectedIndex((prev) => Math.max(prev - 1, -1));
                }
              }}
              onFocus={() => setIsSearchOpen(true)}
              className="bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none w-24 sm:w-48 placeholder:text-xs sm:placeholder:text-sm"
            />
            <button
              onClick={() => handleSearchCommit(searchQuery)}
              className="bg-red-700 hover:bg-red-600 text-white text-xs sm:text-sm font-semibold px-2 sm:px-4 py-1 sm:py-1.5 rounded-full ml-1 sm:ml-2 transition-colors hidden sm:block"
            >
              Search
            </button>
            <button
              onClick={() => handleSearchCommit(searchQuery)}
              className="sm:hidden text-gray-400 hover:text-white mr-1"
            >
              <Search className="w-4 h-4 ml-1" />
            </button>
          </div>

          {isSearchOpen && (
            <div className="absolute top-full right-0 sm:right-auto sm:left-0 mt-2 w-[300px] sm:w-[500px] max-w-[calc(100vw-24px)] md:max-w-[90vw] bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl shadow-2xl overflow-hidden z-50">
              <div className="p-4 max-h-[70vh] overflow-y-auto" id="search-results-container">
                {searchQuery.trim().length >= 3 ? (
                  <>
                    <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-4">
                      Search Results for "{searchQuery}"
                    </h3>
                    {isSearching ? (
                      <div className="text-center py-8 text-gray-500 text-sm flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                        Searching...
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {searchResults.map((item, index) => (
                          <div
                            key={item.id}
                            id={`search-result-${index}`}
                            className={`group cursor-pointer flex flex-col gap-2 p-2 rounded-lg transition-colors ${selectedIndex === index ? "bg-[#333] border border-gray-600 ring-2 ring-red-500" : "hover:bg-[#222] border border-transparent"}`}
                            onClick={() => {
                              handleSearchCommit(searchQuery);
                              onSelectMedia(item);
                              setIsSearchOpen(false);
                              setSearchQuery("");
                            }}
                          >
                            <div className="relative aspect-[2/3] overflow-hidden rounded bg-[#222]">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <div className="absolute top-1 left-1 bg-[#1a1a1a]/95 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-1 font-bold border border-[#333]">
                                <Star className="w-2.5 h-2.5 fill-yellow-500 text-yellow-500" />{" "}
                                {item.rating}
                              </div>
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-white truncate">
                                <HighlightMatch
                                  text={item.title}
                                  highlight={debouncedQuery}
                                />
                              </h4>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span
                                  className={`text-[8px] font-bold px-1 py-0.5 rounded-sm ${item.type === "MOVIE" ? "bg-yellow-600/20 text-yellow-500" : "bg-red-700/20 text-red-500"}`}
                                >
                                  {item.type}
                                </span>
                                {item.quality && (
                                  <span className="text-[8px] font-bold px-1 py-0.5 rounded-sm bg-gray-700 text-white">
                                    {item.quality}
                                  </span>
                                )}
                                <span className="text-[10px] text-gray-400 ml-auto">
                                  {item.year}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500 text-sm">
                        No results found for "{searchQuery}"
                      </div>
                    )}
                  </>
                ) : searchQuery.trim().length > 0 &&
                  searchQuery.trim().length < 3 ? (
                  <div className="text-center py-8 text-gray-500 text-sm">
                    Type at least 3 characters to search...
                  </div>
                ) : (
                  <div className="flex gap-6 relative">
                    {recentSearches.length > 0 && (
                      <div className="flex-1 flex flex-col gap-2 border-r border-[#333] pr-4">
                        <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                          Recent Searches
                        </h3>
                        {recentSearches.map((query, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-3 px-3 py-2 hover:bg-[#222] rounded-lg cursor-pointer text-sm text-white transition-colors"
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
                        <TrendingUp className="w-4 h-4 text-red-500" /> Trending
                      </h3>
                      {trendingSearches.map((query, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 px-3 py-2 hover:bg-[#222] rounded-lg cursor-pointer text-sm text-gray-300 hover:text-white transition-colors"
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

        <div className="relative hidden lg:block shrink-0">
          <div className="flex items-center bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] pl-2 pr-1 py-1.5 rounded-md cursor-pointer transition-colors focus-within:border-gray-500">
            <img
              src={`https://flagcdn.com/w20/${country.toLowerCase()}.png`}
              width="20"
              alt={country}
              className="rounded-sm mr-1 object-contain"
            />
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="bg-transparent text-white font-bold text-sm outline-none appearance-none cursor-pointer pl-1 pr-5"
            >
              <option value="US" className="bg-[#1a1a1a]">
                US
              </option>
              <option value="GB" className="bg-[#1a1a1a]">
                UK
              </option>
              <option value="CA" className="bg-[#1a1a1a]">
                CA
              </option>
              <option value="AU" className="bg-[#1a1a1a]">
                AU
              </option>
              <option value="IN" className="bg-[#1a1a1a]">
                IN
              </option>
            </select>
            <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-4 ml-1 md:ml-2">
            <div className="flex items-center gap-2 text-sm text-gray-300">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="User"
                  className="w-8 h-8 rounded-full border border-[#333]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#222] border border-[#333] flex items-center justify-center">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
              <span className="max-w-[70px] md:max-w-[100px] truncate">
                {user.displayName || user.email?.split("@")[0]}
              </span>
            </div>
            <button
              onClick={() => auth.signOut()}
              className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-gray-400 hover:text-white p-2 rounded-md transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4 md:w-5 md:h-5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onLoginClick}
            className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-white px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-base inline-flex font-semibold rounded-md transition-colors ml-1 whitespace-nowrap shrink-0"
          >
            Sign In
          </button>
        )}
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden flex flex-col absolute top-full left-0 right-0 bg-[#111111] border-b border-[#222222] shadow-2xl p-4 animate-in slide-in-from-top-2">
          {navItems.map((item) => (
            <button
              key={item.view}
              onClick={() => {
                setCurrentView(item.view);
                setIsMobileMenuOpen(false);
              }}
              className={`text-left py-3 px-4 font-bold transition-colors hover:bg-[#1a1a1a] rounded-lg ${
                currentView === item.view
                  ? "text-white bg-[#1a1a1a]"
                  : "text-gray-400"
              }`}
            >
              {item.label}
            </button>
          ))}

          <div className="mt-4 pt-4 border-t border-[#2a2a2a] flex items-center px-4 justify-between">
            <span className="text-gray-400 font-bold text-sm">Region</span>
            <div className="flex items-center bg-[#1a1a1a] border border-[#2a2a2a] pl-2 pr-1 py-1.5 rounded-md relative cursor-pointer">
              <img
                src={`https://flagcdn.com/w20/${country.toLowerCase()}.png`}
                width="20"
                alt={country}
                className="rounded-sm mr-1 object-contain"
              />
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="bg-transparent text-white font-bold text-sm outline-none appearance-none cursor-pointer pl-1 pr-5"
              >
                <option value="US" className="bg-[#1a1a1a]">
                  US
                </option>
                <option value="GB" className="bg-[#1a1a1a]">
                  UK
                </option>
                <option value="CA" className="bg-[#1a1a1a]">
                  CA
                </option>
                <option value="AU" className="bg-[#1a1a1a]">
                  AU
                </option>
                <option value="IN" className="bg-[#1a1a1a]">
                  IN
                </option>
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
