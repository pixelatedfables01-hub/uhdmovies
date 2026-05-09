import { Search, Home, ChevronDown, Star, LogOut, User as UserIcon } from 'lucide-react';
import { ViewState, MediaItem } from '../types';
import { useState, useMemo, useEffect, useRef } from 'react';
import { discoverMovies, latestMovies, latestTv } from '../data';
import { User } from 'firebase/auth';
import { auth } from '../firebase';

interface NavbarProps {
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
  onLoginClick: () => void;
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  isAdmin?: boolean;
  user?: User | null;
}

export default function Navbar({ currentView, setCurrentView, onLoginClick, onSelectMedia, customMedia = [], isAdmin = false, user = null }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem('recentSearches');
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
    const updatedSearches = [q, ...recentSearches.filter(s => s !== q)].slice(0, 5);
    setRecentSearches(updatedSearches);
    localStorage.setItem('recentSearches', JSON.stringify(updatedSearches));
  };

  const allMedia = useMemo(() => {
    const map = new Map<string, MediaItem>();
    [...customMedia, ...discoverMovies, ...latestMovies, ...latestTv].forEach(m => {
      if (!map.has(m.id)) map.set(m.id, m);
    });
    return Array.from(map.values());
  }, [customMedia]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    return allMedia.filter(m => m.title.toLowerCase().includes(query)).slice(0, 6);
  }, [searchQuery, allMedia]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: { label: string; view: ViewState }[] = [
    { label: 'Discover', view: 'discover' },
    { label: 'Movies', view: 'movies' },
    { label: 'TV Series', view: 'tv-series' },
    { label: 'Channels', view: 'channels' }
  ];

  if (isAdmin) {
    navItems.push({ label: 'Admin', view: 'admin' });
  }

  return (
    <nav className="flex items-center justify-between px-6 py-4 bg-[#111111]/90 backdrop-blur-md sticky top-0 z-40 border-b border-[#222222]">
      <div 
        className="flex items-center gap-1 cursor-pointer"
        onClick={() => setCurrentView('home')}
      >
        <span className="text-red-600 font-black text-2xl tracking-tighter">RIDO</span>
        <span className="text-white font-black text-2xl tracking-tighter">MOVIES</span>
      </div>

      <div className="hidden md:flex items-center gap-8">
        <button 
          onClick={() => setCurrentView('home')}
          className={`text-gray-400 hover:text-white transition-colors ${currentView === 'home' ? 'text-white' : ''}`}
        >
          <Home className="w-5 h-5" />
        </button>
        {navItems.map((item) => (
          <button
            key={item.view}
            onClick={() => setCurrentView(item.view)}
            className={`font-medium transition-colors hover:text-white ${
              currentView === item.view ? 'text-white' : 'text-gray-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-4">
        {currentView !== 'home' && (
          <div className="hidden lg:flex relative" ref={searchRef}>
            <div className={`flex items-center bg-[#1a1a1a] rounded-full px-4 py-2 border focus-within:border-gray-500 transition-colors ${isSearchOpen && searchQuery ? 'border-gray-500' : 'border-[#2a2a2a]'}`}>
              <input 
                type="text" 
                placeholder="Movie, Series or IMDB ID" 
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearchCommit(searchQuery);
                  }
                }}
                onFocus={() => setIsSearchOpen(true)}
                className="bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none w-48"
              />
              <button 
                onClick={() => handleSearchCommit(searchQuery)}
                className="bg-red-700 hover:bg-red-600 text-white text-sm font-semibold px-4 py-1.5 rounded-full ml-2 transition-colors"
              >
                Search
              </button>
            </div>

            {isSearchOpen && (searchQuery.trim() || recentSearches.length > 0) && (
              <div className="absolute top-full right-0 mt-2 w-[500px] max-w-[90vw] bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl shadow-2xl overflow-hidden z-50">
                <div className="p-4">
                  {searchQuery.trim() ? (
                    <>
                      <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-4">Search Results for "{searchQuery}"</h3>
                      {searchResults.length > 0 ? (
                        <div className="grid grid-cols-3 gap-4">
                          {searchResults.map(item => (
                            <div 
                              key={item.id} 
                              className="group cursor-pointer flex flex-col gap-2"
                              onClick={() => {
                                handleSearchCommit(searchQuery);
                                onSelectMedia(item);
                                setIsSearchOpen(false);
                                setSearchQuery('');
                              }}
                            >
                               <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#222]">
                                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                  <div className="absolute top-1 left-1 bg-[#1a1a1a]/95 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-1 font-bold border border-[#333]">
                                     <Star className="w-2.5 h-2.5 fill-yellow-500 text-yellow-500" /> {item.rating}
                                  </div>
                                  <div className="absolute bottom-1 left-1 right-1 flex gap-1">
                                    <span className={`text-[8px] font-bold px-1 py-0.5 rounded-sm border ${item.quality === 'HD' ? 'bg-[#1a1a1a] text-white border-white/20' : 'bg-[#1a1a1a] text-red-500 border-red-500/30'}`}>{item.quality}</span>
                                    <span className={`text-[8px] font-bold px-1 py-0.5 rounded-sm ${item.type === 'MOVIE' ? 'bg-yellow-600 text-black' : 'bg-red-700 text-white'}`}>{item.type}</span>
                                  </div>
                               </div>
                               <div>
                                 <h4 className="text-xs font-bold text-white truncate group-hover:text-red-500 transition-colors">{item.title}</h4>
                                 <span className="text-[10px] text-gray-400">{item.year}</span>
                               </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-gray-500 text-sm">No results found for "{searchQuery}"</div>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col gap-2">
                       <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">Recent Searches</h3>
                       {recentSearches.map((query, i) => (
                          <div 
                            key={i} 
                            className="flex items-center gap-3 px-3 py-2 hover:bg-[#222] rounded-lg cursor-pointer text-sm text-white transition-colors"
                            onClick={() => {
                               setSearchQuery(query);
                            }}
                          >
                            <Search className="w-4 h-4 text-gray-500" />
                            {query}
                          </div>
                       ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] px-3 py-2 rounded-md cursor-pointer transition-colors">
          <span role="img" aria-label="US" className="text-lg leading-none">🇺🇸</span>
          <ChevronDown className="w-4 h-4 text-gray-400" />
        </div>

        {user ? (
          <div className="flex items-center gap-4 ml-2">
            <div className="hidden sm:flex items-center gap-2 text-sm text-gray-300">
               {user.photoURL ? (
                 <img src={user.photoURL} alt="User" className="w-8 h-8 rounded-full border border-[#333]" />
               ) : (
                 <div className="w-8 h-8 rounded-full bg-[#222] border border-[#333] flex items-center justify-center">
                   <UserIcon className="w-4 h-4" />
                 </div>
               )}
               <span className="max-w-[100px] truncate">{user.displayName || user.email?.split('@')[0]}</span>
            </div>
            <button 
              onClick={() => auth.signOut()}
              className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-gray-400 hover:text-white p-2 rounded-md transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <button 
            onClick={onLoginClick}
            className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#2a2a2a] text-white px-5 py-2 inline-flex font-semibold rounded-md transition-colors"
          >
            Sign In
          </button>
        )}
      </div>
    </nav>
  );
}
