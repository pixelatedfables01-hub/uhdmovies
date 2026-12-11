'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ArrowRightCircle,
  Share2,
  MessageCircle,
  Send,
  Globe,
  Link2,
  Check,
  Film,
  Tv,
  Star,
  Sparkles,
  ArrowUpLeft,
  ArrowRight,
  X,
  TrendingUp,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import heroCinemaCollage from '@/assets/images/hero_cinema_collage_1796997092710.jpg';
import { useAppContext } from '../components/MediaContext';
import { MediaItem } from '../types';
import { optimizeImageUrl, isOptimizableImageSrc } from '../utils/image';

const escapeRegex = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function MovieSearchLink({ title }: { title: string }) {
  return (
    <Link
      href={`/discover?q=${encodeURIComponent(title)}`}
      className="font-semibold text-white hover:text-green-400 underline decoration-green-600/40 underline-offset-4 transition-colors"
    >
      {title}
    </Link>
  );
}

export default function SeoLandingView() {
  const router = useRouter();
  const { customMedia, handleSelectMedia, ensureCatalogLoaded } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchTypeFilter, setSearchTypeFilter] = useState<'ALL' | 'MOVIE' | 'TV'>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<MediaItem[]>([]);
  const [isRemoteSearching, setIsRemoteSearching] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const trendingSearches = [
    'Inception',
    'Breaking Bad',
    'Avengers',
    'Stranger Things',
    'Money Heist',
    'Interstellar',
  ];

  const shareUrl = 'https://uhdmovie.site/';
  const shareTitle = 'UHD Movies – Watch Dual Audio Movie & 4K HD Online Free';
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(shareTitle);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('recentSearches');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 5));
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isSearchOpen) return;
    const q = searchQuery.trim();
    if (q.length < 1) {
      setRemoteSuggestions([]);
      setIsRemoteSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsRemoteSearching(true);
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : { results: [] }))
        .then((data) => {
          if (!controller.signal.aborted && Array.isArray(data?.results)) {
            setRemoteSuggestions(data.results);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setIsRemoteSearching(false);
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isSearchOpen]);

  const allMatches = useMemo(() => {
    if (!isSearchOpen) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const combinedMap = new Map<string, MediaItem>();
    for (const item of customMedia || []) {
      const titleMatch = item.title && item.title.toLowerCase().includes(q);
      const genreText = String(item.genre || (item.genres || []).join(' ')).toLowerCase();
      const genreMatch = q.length >= 3 && genreText.includes(q);
      if ((titleMatch || genreMatch) && item.status !== 'Draft') {
        combinedMap.set(item.id, item);
      }
    }
    for (const item of remoteSuggestions) {
      if (item?.id && item.title && !combinedMap.has(item.id) && item.status !== 'Draft') {
        combinedMap.set(item.id, item);
      }
    }

    const matches = Array.from(combinedMap.values());
    matches.sort((a, b) => {
      const aTitle = a.title.toLowerCase();
      const bTitle = b.title.toLowerCase();
      const aStarts = aTitle.startsWith(q);
      const bStarts = bTitle.startsWith(q);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      const aIncludes = aTitle.includes(q);
      const bIncludes = bTitle.includes(q);
      if (aIncludes && !bIncludes) return -1;
      if (!aIncludes && bIncludes) return 1;
      const aRating = parseFloat(String(a.rating || 0)) || 0;
      const bRating = parseFloat(String(b.rating || 0)) || 0;
      return bRating - aRating || aTitle.localeCompare(bTitle);
    });
    return matches;
  }, [searchQuery, customMedia, remoteSuggestions, isSearchOpen]);

  const movieMatchCount = useMemo(
    () => allMatches.filter((m) => m.type !== 'TV').length,
    [allMatches]
  );
  const tvMatchCount = useMemo(
    () => allMatches.filter((m) => m.type === 'TV').length,
    [allMatches]
  );

  const titleSuggestions = useMemo(() => {
    const filtered =
      searchTypeFilter === 'ALL'
        ? allMatches
        : allMatches.filter((m) => (searchTypeFilter === 'TV' ? m.type === 'TV' : m.type !== 'TV'));
    return filtered.slice(0, 8);
  }, [allMatches, searchTypeFilter]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery, searchTypeFilter]);

  const saveRecentSearch = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    const updated = [clean, ...recentSearches.filter((s) => s !== clean)].slice(0, 5);
    setRecentSearches(updated);
    try {
      localStorage.setItem('recentSearches', JSON.stringify(updated));
    } catch {}
  };

  const handleSearchCommit = (query: string) => {
    const q = query.trim();
    if (!q) {
      inputRef.current?.focus();
      setIsSearchOpen(true);
      return;
    }
    saveRecentSearch(q);
    setIsSearchOpen(false);
    const typeQuery = searchTypeFilter !== 'ALL' ? `&type=${searchTypeFilter}` : '';
    router.push(`/discover?q=${encodeURIComponent(q)}${typeQuery}`);
  };

  const handleCopyShareLink = async () => {
    const currentUrl = typeof window !== 'undefined' ? window.location.href : shareUrl;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      toast.success('Link copied to clipboard!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Unable to copy link');
    }
  };

  const HighlightMatch = ({ text, highlight }: { text: string; highlight: string }) => {
    if (!highlight.trim()) return <span>{text}</span>;
    try {
      const regex = new RegExp(`(${escapeRegex(highlight.trim())})`, 'gi');
      const parts = text.split(regex);
      return (
        <span>
          {parts.map((part, i) =>
            regex.test(part) ? (
              <span key={i} className="text-green-400 font-extrabold bg-green-950/40 px-0.5 rounded">
                {part}
              </span>
            ) : (
              <span key={i}>{part}</span>
            )
          )}
        </span>
      );
    } catch {
      return <span>{text}</span>;
    }
  };

  const articleSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': 'https://uhdmovie.site/#webpage',
        name: 'UHD Movies – Watch Dual Audio Movie & 4K HD Online Free',
        url: 'https://uhdmovie.site/',
        inLanguage: 'en',
        description:
          'Watch UHD Movies in 4K & HD online. Your all movies hub for dual audio movie streams, South movie Hindi dubbed, Bollywood & Telugu OTT hits.',
        mainEntity: {
          '@type': 'Article',
          headline:
            'UHD Movies Guide: All Movies Hub for Dual Audio Movie, South Hindi Dubbed & 4K HD Online',
          inLanguage: 'en',
          keywords:
            'uhd movies, dual audio movie, uhd movies hd, uhd movies bollywood, uhd movies 4k, movie watch online, latest ott releases movies, justwatch free movies online, free full movies hindi, dhurandhar movie watch online, ibomma telugu movies, all movies hub, south movie hindi dubbed',
          author: {
            '@type': 'Organization',
            name: 'UHDMovies',
          },
          publisher: {
            '@type': 'Organization',
            name: 'UHDMovies',
            url: 'https://uhdmovie.site/',
          },
        },
      },
      {
        '@type': 'FAQPage',
        '@id': 'https://uhdmovie.site/#faq',
        inLanguage: 'en',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How to watch any movie for free on UHD Movies?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Use the UHD Movies search bar above or visit the Movies and Discover pages in our all movies hub to pick any title, select your preferred 4K UHD or 1080p HD mirror, and press play with zero sign-up required.',
            },
          },
          {
            '@type': 'Question',
            name: 'Where can I find What Will People Say movie watch online free?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'You can search for What Will People Say (2017) directly on UHD Movies to view cast details, ratings, and available HD or dual audio streaming mirrors.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I watch UHD Movies Bollywood, South movie Hindi dubbed, and Telugu hits?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. UHD Movies serves as an all movies hub featuring UHD Movies Bollywood hits, free full movies Hindi dubbed editions, South movie Hindi dubbed action blockbusters, and regional streams popular with iBomma Telugu movies fans.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I find Dhurandhar movie watch online in 4K HD and dual audio?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Search Dhurandhar inside our catalog for Dhurandhar movie watch online availability, cast profiles, trailers, and 4K UHD or 1080p HD playback options once streaming releases go live.',
            },
          },
          {
            '@type': 'Question',
            name: 'How quickly are the latest OTT releases movies added?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'New digital premieres and latest OTT releases movies are synced regularly, complementing discovery tools like JustWatch free movies online so you never miss fresh weekend releases.',
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="flex-grow flex flex-col bg-[#111111] text-gray-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />

      {/* Cinematic Hero Banner */}
      <section className="relative w-full border-b border-white/10">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <Image
            src={heroCinemaCollage}
            alt="UHD Movies 4K and Dual Audio Movie Cinema Backdrop"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/70 to-[#111111]"
          />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-10 pb-12 sm:pt-14 sm:pb-16 flex flex-col items-center text-center">
          {/* Brand Logo Lockup */}
          <div className="flex items-center justify-center gap-0.5 mb-2 select-none drop-shadow-[0_4px_24px_rgba(22,163,74,0.35)]">
            <span className="text-green-500 font-black text-4xl sm:text-5xl md:text-6xl tracking-tighter">
              UHD
            </span>
            <span className="text-white font-black text-4xl sm:text-5xl md:text-6xl tracking-tighter">
              Movies
            </span>
          </div>

          <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight text-balance max-w-2xl mb-2">
            Watch UHD Movies &amp; Every Dual Audio Movie in 4K HD Online
          </h1>
          <p className="text-xs sm:text-sm text-gray-300 max-w-2xl mb-6 text-pretty">
            Stream UHD Movies HD and 4K releases, UHD Movies Bollywood hits, free full movies in
            Hindi, and the latest OTT releases movies without registration.
          </p>

          {/* Social Share Row */}
          <div
            aria-label="Share UHDMovies"
            className="flex flex-wrap items-center justify-center gap-2 mb-7"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-300 px-2.5 py-1.5">
              <Share2 className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
              <span>Share</span>
            </span>

            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on Facebook"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Facebook</span>
            </a>

            <a
              href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on X"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>X</span>
            </a>

            <a
              href={`https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on WhatsApp"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>

            <a
              href={`https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on Reddit"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#EA580C] hover:bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reddit</span>
            </a>

            <a
              href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on Telegram"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Telegram</span>
            </a>

            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-label="Copy link"
              className="min-h-[38px] px-3.5 py-1.5 rounded bg-[#1f2937] hover:bg-[#374151] border border-white/10 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>

          {/* Search Bar */}
          <div className="w-full max-w-3xl relative" ref={searchRef}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedIndex >= 0 && selectedIndex < titleSuggestions.length) {
                  const item = titleSuggestions[selectedIndex];
                  saveRecentSearch(item.title);
                  onSelectAndOpen(item);
                } else {
                  handleSearchCommit(searchQuery);
                }
              }}
              className={`flex items-center gap-2 w-full bg-[#16161a]/95 backdrop-blur-xl rounded-full pl-4 sm:pl-5 pr-1.5 py-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] border transition-all duration-200 focus-within:border-green-500/80 focus-within:ring-4 focus-within:ring-green-500/15 ${
                isSearchOpen && searchQuery ? 'border-zinc-500' : 'border-white/15 hover:border-white/25'
              }`}
            >
              <Search className="w-5 h-5 text-green-400 shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                enterKeyHint="search"
                aria-label="Search movies and TV shows"
                placeholder="Search movies, TV shows, dual audio..."
                value={searchQuery}
                onChange={(e) => {
                  ensureCatalogLoaded();
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => {
                  ensureCatalogLoaded();
                  setIsSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((prev) => Math.min(prev + 1, titleSuggestions.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((prev) => Math.max(prev - 1, -1));
                  } else if (e.key === 'Escape') {
                    setIsSearchOpen(false);
                    inputRef.current?.blur();
                  }
                }}
                className="flex-1 min-w-0 bg-transparent text-white placeholder-gray-400 py-2.5 pr-2 text-sm sm:text-base focus:outline-none truncate"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchTypeFilter('ALL');
                    setIsSearchOpen(true);
                    inputRef.current?.focus();
                  }}
                  className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search catalog"
                className="bg-green-600 hover:bg-green-500 active:scale-95 text-white px-5 sm:px-7 py-2.5 sm:py-3 min-h-[44px] rounded-full flex items-center justify-center gap-2 font-bold text-sm shadow-lg shadow-green-600/25 transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Search</span>
              </button>
            </form>

            {isSearchOpen && (
              <div className="absolute top-full left-0 right-0 mt-3 bg-[#141417]/98 backdrop-blur-xl border border-[#2e2e32] rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.8)] overflow-hidden z-50 text-left">
                <div className="p-4 sm:p-5 max-h-[68vh] overflow-y-auto custom-scrollbar">
                  {searchQuery.trim().length > 0 ? (
                    <div className="flex flex-col gap-4">
                      {/* Header + Interactive Filter Tabs */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                        <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
                          <Sparkles className="w-3.5 h-3.5 text-green-500 shrink-0" aria-hidden="true" />
                          <span>Search Results</span>
                          {isRemoteSearching && (
                            <span className="text-[11px] font-medium text-green-400">Updating...</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 p-1 bg-[#1e1e22] rounded-lg border border-white/5">
                          <button
                            type="button"
                            onClick={() => setSearchTypeFilter('ALL')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              searchTypeFilter === 'ALL'
                                ? 'bg-green-600 text-white shadow-sm'
                                : 'text-gray-400 hover:text-white'
                            }`}
                          >
                            All <span className="tabular-nums opacity-80">({allMatches.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSearchTypeFilter('MOVIE')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                              searchTypeFilter === 'MOVIE'
                                ? 'bg-green-600 text-white shadow-sm'
                                : 'text-gray-400 hover:text-white'
                            }`}
                          >
                            <Film className="w-3 h-3" aria-hidden="true" />
                            <span>Movies</span>
                            <span className="tabular-nums opacity-80">({movieMatchCount})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSearchTypeFilter('TV')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                              searchTypeFilter === 'TV'
                                ? 'bg-green-600 text-white shadow-sm'
                                : 'text-gray-400 hover:text-white'
                            }`}
                          >
                            <Tv className="w-3 h-3" aria-hidden="true" />
                            <span>TV Shows</span>
                            <span className="tabular-nums opacity-80">({tvMatchCount})</span>
                          </button>
                        </div>
                      </div>

                      {isRemoteSearching && titleSuggestions.length === 0 ? (
                        <div className="py-10 flex flex-col items-center justify-center gap-3 text-gray-400 text-sm">
                          <div className="w-6 h-6 border-2 border-green-500/30 border-t-green-500 rounded-full animate-spin" />
                          <span>Searching movies &amp; TV shows...</span>
                        </div>
                      ) : titleSuggestions.length > 0 ? (
                        <>
                          {/* List Results */}
                          <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                            {titleSuggestions.map((item, index) => {
                              const isSelected = selectedIndex === index;
                              const isTv = item.type === 'TV';
                              const genrePreview =
                                item.genres && item.genres.length > 0
                                  ? item.genres.slice(0, 2).join(', ')
                                  : item.genre || '';

                              return (
                                <div
                                  key={`landing-sug-${item.id}`}
                                  className={`group flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'bg-green-600/20 text-white ring-1 ring-green-500/50'
                                      : 'hover:bg-[#1f1f24] text-gray-200 hover:text-white'
                                  }`}
                                  onClick={() => {
                                    saveRecentSearch(item.title);
                                    onSelectAndOpen(item);
                                  }}
                                >
                                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                    <div className="relative w-11 h-16 rounded-lg overflow-hidden bg-[#222226] border border-white/10 shrink-0 flex items-center justify-center">
                                      {isOptimizableImageSrc(optimizeImageUrl(item.imageUrl, 'thumb')) ? (
                                        <Image
                                          src={optimizeImageUrl(item.imageUrl, 'thumb')}
                                          alt={item.title}
                                          width={44}
                                          height={64}
                                          sizes="44px"
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                        />
                                      ) : isTv ? (
                                        <Tv className="w-5 h-5 text-green-400" aria-hidden="true" />
                                      ) : (
                                        <Film className="w-5 h-5 text-yellow-400" aria-hidden="true" />
                                      )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <span className="text-sm sm:text-[15px] font-bold truncate block text-white group-hover:text-green-400 transition-colors">
                                        <HighlightMatch text={item.title} highlight={searchQuery} />
                                      </span>
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-400 mt-1">
                                        <span
                                          className={`font-bold inline-flex items-center gap-1 ${
                                            isTv ? 'text-green-400' : 'text-yellow-400'
                                          }`}
                                        >
                                          {isTv ? (
                                            <Tv className="w-3 h-3" aria-hidden="true" />
                                          ) : (
                                            <Film className="w-3 h-3" aria-hidden="true" />
                                          )}
                                          {isTv ? 'TV Show' : 'Movie'}
                                        </span>
                                        {item.year && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="tabular-nums">{item.year}</span>
                                          </>
                                        )}
                                        {item.quality && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="text-gray-300 font-medium">{item.quality}</span>
                                          </>
                                        )}
                                        {item.rating && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="inline-flex items-center gap-0.5 text-yellow-400 font-semibold tabular-nums">
                                              <Star className="w-3 h-3 fill-yellow-400" aria-hidden="true" />
                                              {item.rating}
                                            </span>
                                          </>
                                        )}
                                        {genrePreview && (
                                          <>
                                            <span aria-hidden="true" className="hidden sm:inline">·</span>
                                            <span className="hidden sm:inline truncate max-w-[180px]">
                                              {genrePreview}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    title="Fill title into search"
                                    aria-label={`Fill ${item.title} into search`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSearchQuery(item.title);
                                      inputRef.current?.focus();
                                    }}
                                    className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white shrink-0 ml-2 transition-colors cursor-pointer"
                                  >
                                    <ArrowUpLeft className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>

                          {/* Visual Quick Poster Grid */}
                          <div className="pt-3 border-t border-white/10">
                            <span className="text-xs font-bold text-gray-400 block mb-2.5">
                              Quick Poster Previews
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              {titleSuggestions.slice(0, 4).map((item) => {
                                const isTv = item.type === 'TV';
                                return (
                                  <div
                                    key={`landing-poster-${item.id}`}
                                    className="group cursor-pointer flex flex-col gap-1.5 p-1.5 rounded-xl bg-[#1b1b20] hover:bg-[#232329] border border-white/5 transition-colors"
                                    onClick={() => {
                                      saveRecentSearch(item.title);
                                      onSelectAndOpen(item);
                                    }}
                                  >
                                    <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#222226]">
                                      {isOptimizableImageSrc(optimizeImageUrl(item.imageUrl, 'thumb')) ? (
                                        <Image
                                          src={optimizeImageUrl(item.imageUrl, 'thumb')}
                                          alt={item.title}
                                          fill
                                          sizes="(max-width: 640px) 40vw, 150px"
                                          referrerPolicy="no-referrer"
                                          className="object-cover group-hover:scale-105 transition-transform duration-200"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-500">
                                          {isTv ? <Tv className="w-6 h-6" /> : <Film className="w-6 h-6" />}
                                        </div>
                                      )}
                                      <div
                                        aria-hidden="true"
                                        className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/85 to-transparent"
                                      />
                                      {item.rating && (
                                        <div className="absolute top-1.5 left-1.5 bg-black/80 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-0.5 font-bold tabular-nums">
                                          <Star className="w-2.5 h-2.5 fill-yellow-400 text-yellow-400" aria-hidden="true" />
                                          {item.rating}
                                        </div>
                                      )}
                                      <span
                                        className={`absolute bottom-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/80 ${
                                          isTv ? 'text-green-400' : 'text-yellow-400'
                                        }`}
                                      >
                                        {isTv ? 'TV' : 'Movie'}
                                      </span>
                                    </div>
                                    <span className="text-xs font-semibold text-white truncate px-0.5 group-hover:text-green-400 transition-colors">
                                      {item.title}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSearchCommit(searchQuery)}
                            className="w-full py-2.5 px-4 bg-[#222227] hover:bg-green-600 hover:text-white text-gray-200 text-xs font-bold rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span>
                              See all{' '}
                              {searchTypeFilter === 'MOVIE'
                                ? 'Movies'
                                : searchTypeFilter === 'TV'
                                ? 'TV Shows'
                                : 'results'}{' '}
                              for &ldquo;{searchQuery}&rdquo;
                            </span>
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <div className="text-center py-7 text-gray-400 text-sm">
                          <p className="mb-2">
                            No {searchTypeFilter === 'MOVIE' ? 'movies' : searchTypeFilter === 'TV' ? 'TV shows' : 'titles'} match &ldquo;{searchQuery}&rdquo;
                          </p>
                          <div className="flex items-center justify-center gap-4">
                            {searchTypeFilter !== 'ALL' && (
                              <button
                                type="button"
                                onClick={() => setSearchTypeFilter('ALL')}
                                className="text-xs text-gray-300 hover:text-white underline font-semibold cursor-pointer"
                              >
                                Show all types
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSearchCommit(searchQuery)}
                              className="text-xs text-green-400 hover:text-green-300 underline font-semibold cursor-pointer"
                            >
                              Search everywhere on Discover &rarr;
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-6">
                      {recentSearches.length > 0 && (
                        <div className="sm:flex-1 flex flex-col gap-2 sm:border-r border-white/10 sm:pr-4">
                          <h3 className="text-gray-400 text-xs font-bold flex items-center gap-1.5 mb-1">
                            <Clock className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                            <span>Recent Searches</span>
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {recentSearches.map((query, i) => (
                              <button
                                type="button"
                                key={i}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e1e23] hover:bg-[#27272e] border border-white/10 rounded-lg cursor-pointer text-xs font-medium text-gray-200 hover:text-white transition-colors"
                                onClick={() => {
                                  setSearchQuery(query);
                                  setIsSearchOpen(true);
                                  inputRef.current?.focus();
                                }}
                              >
                                <Search className="w-3 h-3 text-gray-400" aria-hidden="true" />
                                <span>{query}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="sm:flex-1 flex flex-col gap-2">
                        <h3 className="text-gray-400 text-xs font-bold flex items-center gap-1.5 mb-1">
                          <TrendingUp className="w-3.5 h-3.5 text-green-500" aria-hidden="true" />
                          <span>Popular Searches</span>
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {trendingSearches.map((query, i) => (
                            <button
                              type="button"
                              key={i}
                              className="px-3 py-1.5 bg-[#1e1e23] hover:bg-green-600/20 hover:border-green-500/40 border border-white/10 rounded-lg cursor-pointer text-xs font-medium text-gray-200 hover:text-white transition-colors"
                              onClick={() => {
                                setSearchQuery(query);
                                setIsSearchOpen(true);
                                inputRef.current?.focus();
                              }}
                            >
                              {query}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top Primary CTA Button */}
      <div className="flex justify-center py-8 sm:py-10 px-4">
        <Link
          href="/movies"
          className="inline-flex items-center justify-center gap-2.5 bg-green-600 hover:bg-green-500 text-white font-bold text-sm sm:text-base px-8 py-3.5 rounded-full shadow-[0_6px_25px_rgba(22,163,74,0.35)] transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
        >
          <span>Go to UHDMovies</span>
          <ArrowRightCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {/* Long-Form SEO Editorial Article */}
      <article className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-8 space-y-8 text-[15px] sm:text-base leading-relaxed text-gray-300">
        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            UHD Movies – Your All Movies Hub for Movie Watch Online Free
          </h2>
          <p>
            <strong className="text-white font-semibold">UHD Movies</strong> is built as a fast,
            dependable <strong className="text-white font-semibold">all movies hub</strong> for
            viewers seeking a seamless{' '}
            <strong className="text-white font-semibold">movie watch online</strong> experience
            without registration or monthly fees. Whether you want{' '}
            <strong className="text-white font-semibold">UHD Movies 4K</strong> cinema transfers or
            lightweight <strong className="text-white font-semibold">UHD Movies HD</strong>{' '}
            streams, our catalog connects you directly to{' '}
            <Link href="/movies" className="text-green-400 hover:text-green-300 underline underline-offset-4">
              thousands of full movies
            </Link>{' '}
            and{' '}
            <Link href="/tv-series" className="text-green-400 hover:text-green-300 underline underline-offset-4">
              trending TV shows
            </Link>{' '}
            across Sci-Fi, Action, Thriller, Comedy, Romance, and Drama.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Stream Any Dual Audio Movie, South Movie Hindi Dubbed &amp; Free Full Movies in Hindi
          </h2>
          <p>
            Finding a crisp <strong className="text-white font-semibold">dual audio movie</strong>{' '}
            with clean sound shouldn&apos;t require jumping between broken links. On UHDMovies,
            every dual audio and multi-audio release lets you switch between Hindi, Tamil, Telugu,
            Kannada, Malayalam, and original English tracks in seconds. Fans searching for{' '}
            <strong className="text-white font-semibold">south movie Hindi dubbed</strong>{' '}
            blockbusters, <strong className="text-white font-semibold">free full movies Hindi</strong>{' '}
            streams, or <strong className="text-white font-semibold">UHD Movies Bollywood</strong>{' '}
            hits can also pair playback with multi-language subtitles from the very first click.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            UHD Movies 4K vs. UHD Movies HD &amp; Latest OTT Releases Movies
          </h2>
          <p>
            Our editorial team updates the{' '}
            <Link href="/home" className="text-green-400 hover:text-green-300 underline underline-offset-4">
              Trending &amp; Top Rated hub
            </Link>{' '}
            daily so you can keep up with the{' '}
            <strong className="text-white font-semibold">latest OTT releases movies</strong>,
            theatrical blockbusters, and regional cinema premieres. Pick{' '}
            <strong className="text-white font-semibold">UHD Movies 4K</strong> (2160p) when
            watching on a big screen with high-speed Wi-Fi, or step down to adaptive{' '}
            <strong className="text-white font-semibold">UHD Movies HD</strong> (1080p/720p) for
            instant, buffer-free mobile playback.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Discover Like JustWatch Free Movies Online &amp; iBomma Telugu Movies Guides
          </h2>
          <p>
            Many movie lovers start by browsing aggregators like{' '}
            <strong className="text-white font-semibold">JustWatch free movies online</strong> or
            regional portals known for{' '}
            <strong className="text-white font-semibold">iBomma Telugu movies</strong> to track
            what is trending across platforms. Use our{' '}
            <Link href="/discover" className="text-green-400 hover:text-green-300 underline underline-offset-4">
              Discover filter
            </Link>{' '}
            and{' '}
            <Link href="/collections" className="text-green-400 hover:text-green-300 underline underline-offset-4">
              curated franchise collections
            </Link>{' '}
            inside this <strong className="text-white font-semibold">all movies hub</strong> to sort
            Telugu, Tamil, Bollywood, and Hollywood titles by genre, release year, IMDb rating, and
            audio language in seconds.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            How to Watch Any Movie for Free Safely on UHDMovies
          </h2>
          <p>
            If you have ever wondered{' '}
            <strong className="text-white font-semibold">how to watch any movie for free</strong>{' '}
            without intrusive pop-ups or risky software downloads, the steps are simple: search the
            title above, open its detail page, and choose an active HD or 4K server. UHDMovies
            never requires credit cards or account sign-ups, indexes publicly available third-party
            streams, and works smoothly with standard browser privacy tools and a trusted VPN where
            local regulations apply.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Why Viewers Choose UHD Movies
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-gray-300">
            <li>
              Adaptive <strong className="text-white font-semibold">UHD Movies 4K</strong> (2160p)
              and <strong className="text-white font-semibold">UHD Movies HD</strong> (1080p/720p)
              resolutions.
            </li>
            <li>
              Extensive <strong className="text-white font-semibold">dual audio movie</strong>{' '}
              library covering Hindi, Tamil, Telugu, Kannada, Malayalam, and English.
            </li>
            <li>
              Dedicated <strong className="text-white font-semibold">UHD Movies Bollywood</strong>{' '}
              and <strong className="text-white font-semibold">free full movies Hindi</strong>{' '}
              collections.
            </li>
            <li>
              Daily updates tracking the{' '}
              <strong className="text-white font-semibold">latest OTT releases movies</strong> and
              trending series.
            </li>
            <li>Reliable backup playback mirrors with multi-language subtitle support.</li>
            <li>No mandatory sign-up, subscription fees, or cluttered dark patterns.</li>
            <li>Instant search filtering across movies, TV shows, genres, and release years.</li>
          </ul>
        </section>

        {/* Curated List 1 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Must-Watch UHD Movies 4K, Bollywood &amp; South Hindi Dubbed Hits
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="Dhurandhar" />: Ranveer Singh leads this high-stakes spy
              action thriller—one of the top searched titles for{' '}
              <strong className="text-white font-semibold">dhurandhar movie watch online</strong>{' '}
              in crisp 4K UHD and multi-audio formats.
            </li>
            <li>
              <MovieSearchLink title="Jawan" />: Atlee&apos;s high-octane Bollywood action
              blockbuster starring Shah Rukh Khan shines in 4K UHD and multi-audio tracks with
              electrifying set pieces.
            </li>
            <li>
              <MovieSearchLink title="RRR" />: S. S. Rajamouli&apos;s global phenomenon delivers
              jaw-dropping Telugu spectacle,{' '}
              <strong className="text-white font-semibold">south movie Hindi dubbed</strong> audio,
              and unforgettable dual audio energy.
            </li>
            <li>
              <MovieSearchLink title="3 Idiots" />: Rajkumar Hirani&apos;s beloved Hindi classic
              balances razor-sharp campus comedy with enduring emotional heart.
            </li>
            <li>
              <MovieSearchLink title="Dune: Part Two" />: Denis Villeneuve&apos;s sci-fi epic is a
              showcase for <strong className="text-white font-semibold">UHD Movies 4K</strong>{' '}
              cinematography and immersive dual audio sound design.
            </li>
            <li>
              <MovieSearchLink title="What Will People Say" />: Iram Haq&apos;s powerful,
              award-winning drama follows a young woman navigating family expectations between
              Norway and Pakistan.
            </li>
          </ol>
        </section>

        {/* Curated List 2 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Top Good Movies to Watch (Classics &amp; Thrillers)
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="Rush" />: Ron Howard&apos;s electrifying 2013 Formula One
              drama starring Chris Hemsworth and Daniel Brühl captures the fierce rivalry between
              James Hunt and Niki Lauda with visceral racing sequences and standout performances.
            </li>
            <li>
              <MovieSearchLink title="Titanic" />: James Cameron&apos;s monumental epic blends
              breathtaking disaster spectacle with timeless romance, transporting audiences into one
              of cinema&apos;s most unforgettable voyages.
            </li>
            <li>
              <MovieSearchLink title="Zodiac" />: David Fincher&apos;s gripping investigative
              masterpiece follows journalists and detectives consumed by the hunt for the Zodiac
              Killer, delivering relentless tension from start to finish.
            </li>
            <li>
              <MovieSearchLink title="Crimson Peak" />: Guillermo del Toro&apos;s lush gothic
              romance unfolds inside a haunting, blood-stained estate packed with atmospheric design
              and eerie mystery.
            </li>
            <li>
              <MovieSearchLink title="As Good As It Gets" />: Directed by James L. Brooks, this
              sharp romantic comedy-drama pairs Jack Nicholson, Helen Hunt, and Greg Kinnear in an
              enduring story about unlikely connection.
            </li>
          </ol>
        </section>

        {/* Curated List 3 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Latest OTT Releases &amp; Fan Favorites to Stream Online
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="Deadpool" />: Ryan Reynolds headlines this irreverent
              superhero hit packed with razor-sharp humor, kinetic action choreography, and heartfelt
              stakes.
            </li>
            <li>
              <MovieSearchLink title="La La Land" />: Damien Chazelle&apos;s vibrant modern musical
              follows an aspiring actress and a jazz pianist chasing big dreams under the lights of
              Los Angeles.
            </li>
            <li>
              <MovieSearchLink title="The Hate U Give" />: Anchored by a powerhouse performance from
              Amandla Stenberg, this moving drama explores courage, community, and finding your
              voice when it matters most.
            </li>
            <li>
              <MovieSearchLink title="500 Days of Summer" />: A witty, non-linear look at modern
              romance that captures both the euphoria and heartbreak of falling in love.
            </li>
            <li>
              <MovieSearchLink title="Aquaman" />: Jason Momoa leads a colorful undersea adventure
              packed with mythic world-building, high-energy battles, and larger-than-life charm.
            </li>
          </ol>
        </section>

        {/* Curated List 4 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Critically Acclaimed Dramas in UHD Movies HD
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="The Notebook" />: Ryan Gosling and Rachel McAdams star in
              the beloved 2004 romantic drama chronicling a lifelong love story framed through pages
              of memory.
            </li>
            <li>
              <MovieSearchLink title="Life Is Beautiful" />: Roberto Benigni&apos;s deeply moving
              Italian classic balances warmth, humor, and heartbreaking devotion in the darkest of
              times.
            </li>
            <li>
              <MovieSearchLink title="Call Me by Your Name" />: Set against a sun-drenched Italian
              summer in 1983, this intimate coming-of-age drama features unforgettable performances
              from Timothée Chalamet and Armie Hammer.
            </li>
            <li>
              <MovieSearchLink title="To Kill a Mockingbird" />: Gregory Peck delivers an iconic
              turn as Atticus Finch in the timeless adaptation of Harper Lee&apos;s Pulitzer
              Prize-winning novel.
            </li>
            <li>
              <MovieSearchLink title="Little Women" />: Greta Gerwig&apos;s radiant 2019 adaptation
              brings fresh warmth, wit, and emotional depth to the March sisters&apos; classic
              story.
            </li>
          </ol>
        </section>

        {/* Curated List 5 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Good Movies to Watch on Halloween &amp; Holiday Nights
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="The Sixth Sense" />: M. Night Shyamalan&apos;s eerie
              supernatural thriller remains one of the most chilling and quotable mystery films ever
              made.
            </li>
            <li>
              <MovieSearchLink title="Us" />: Jordan Peele crafts a nerve-wracking psychological
              nightmare when a family&apos;s vacation turns into a confrontation with their own
              doppelgängers.
            </li>
            <li>
              <MovieSearchLink title="A Quiet Place" />: Tense, inventive, and emotionally grounded,
              this modern horror standout turns every whisper into life-or-death suspense.
            </li>
            <li>
              <MovieSearchLink title="Home Alone" />: Macaulay Culkin shines as resourceful Kevin
              McCallister defending his family home with unforgettable booby traps and holiday slapstick.
            </li>
            <li>
              <MovieSearchLink title="Love Actually" />: Richard Curtis&apos;s beloved ensemble
              holiday classic weaves together ten interlocking London romances in the weeks leading
              up to Christmas.
            </li>
          </ol>
        </section>

        {/* Frequently Asked Questions (Targeting Question Keywords & Rich Snippets) */}
        <section
          aria-labelledby="faq-heading"
          className="space-y-4 pt-4 border-t border-white/10"
        >
          <h2 id="faq-heading" className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Frequently Asked Questions About UHD Movies
          </h2>
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#18181c] border border-white/10 space-y-1.5">
              <h3 className="text-base font-bold text-white">
                How to watch any movie for free on UHD Movies?
              </h3>
              <p className="text-sm text-gray-300">
                Enter the film or series name in the UHD Movies search bar above or browse our{' '}
                <strong className="text-gray-200 font-medium">all movies hub</strong>, click the
                matching result, and select a stream server. You can switch between 4K UHD and HD
                playback instantly with no registration required.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#18181c] border border-white/10 space-y-1.5">
              <h3 className="text-base font-bold text-white">
                Where can I find What Will People Say movie watch online free?
              </h3>
              <p className="text-sm text-gray-300">
                Critically acclaimed drama <MovieSearchLink title="What Will People Say" /> (<em>Hva
                vil folk si</em>) can be looked up directly through our catalog search—making it
                easy for anyone searching{' '}
                <strong className="text-gray-200 font-medium">
                  what will.people say movie watch online free
                </strong>{' '}
                to check ratings, synopsis, and available HD or dual audio streams in one place.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#18181c] border border-white/10 space-y-1.5">
              <h3 className="text-base font-bold text-white">
                Can I watch UHD Movies Bollywood, South movie Hindi dubbed, and Telugu hits?
              </h3>
              <p className="text-sm text-gray-300">
                Yes. Alongside <strong className="text-gray-200 font-medium">UHD Movies Bollywood</strong>{' '}
                titles and <strong className="text-gray-200 font-medium">free full movies Hindi</strong>{' '}
                dubbed releases, you can stream{' '}
                <strong className="text-gray-200 font-medium">south movie Hindi dubbed</strong>{' '}
                blockbusters as well as Telugu originals popular with{' '}
                <strong className="text-gray-200 font-medium">iBomma Telugu movies</strong> fans.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#18181c] border border-white/10 space-y-1.5">
              <h3 className="text-base font-bold text-white">
                Can I find Dhurandhar movie watch online in 4K HD and dual audio?
              </h3>
              <p className="text-sm text-gray-300">
                Yes. Search <MovieSearchLink title="Dhurandhar" /> in our catalog for{' '}
                <strong className="text-gray-200 font-medium">dhurandhar movie watch online</strong>{' '}
                availability, cast profiles, trailers, and 4K UHD or 1080p HD playback options once
                streaming releases go live.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#18181c] border border-white/10 space-y-1.5">
              <h3 className="text-base font-bold text-white">
                How quickly are the latest OTT releases movies added?
              </h3>
              <p className="text-sm text-gray-300">
                New digital premieres and{' '}
                <strong className="text-gray-200 font-medium">latest OTT releases movies</strong>{' '}
                are synced regularly, complementing discovery tools like{' '}
                <strong className="text-gray-200 font-medium">JustWatch free movies online</strong>{' '}
                so you never miss fresh weekend releases.
              </p>
            </div>
          </div>
        </section>
      </article>

      {/* Bottom Primary CTA Button */}
      <div className="flex justify-center pt-4 pb-12 px-4">
        <Link
          href="/movies"
          className="inline-flex items-center justify-center gap-2.5 bg-green-600 hover:bg-green-500 text-white font-bold text-sm sm:text-base px-8 py-3.5 rounded-full shadow-[0_6px_25px_rgba(22,163,74,0.35)] transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
        >
          <span>Go to UHDMovies</span>
          <ArrowRightCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  function onSelectAndOpen(item: MediaItem) {
    setIsSearchOpen(false);
    setSearchQuery('');
    handleSelectMedia(item);
  }
}
