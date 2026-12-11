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
} from 'lucide-react';
import toast from 'react-hot-toast';
import heroCinemaCollage from '@/assets/images/hero_cinema_collage_1796997092710.jpg';
import SEO from '../components/SEO';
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
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<MediaItem[]>([]);
  const [isRemoteSearching, setIsRemoteSearching] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const shareUrl = 'https://uhdmovie.site/';
  const shareTitle = 'UHDMovies – Watch UHD & Dual Audio Movies and TV Shows Online Free';
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(shareTitle);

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
    if (q.length < 2) {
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
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isSearchOpen]);

  const titleSuggestions = useMemo(() => {
    if (!isSearchOpen) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const combinedMap = new Map<string, MediaItem>();
    for (const item of customMedia || []) {
      if (item.title && item.title.toLowerCase().includes(q)) {
        combinedMap.set(item.id, item);
      }
    }
    for (const item of remoteSuggestions) {
      if (item?.id && item.title && !combinedMap.has(item.id)) {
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
      const aRating = parseFloat(String(a.rating || 0)) || 0;
      const bRating = parseFloat(String(b.rating || 0)) || 0;
      return bRating - aRating || aTitle.localeCompare(bTitle);
    });
    return matches.slice(0, 8);
  }, [searchQuery, customMedia, remoteSuggestions, isSearchOpen]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  const handleSearchCommit = (query: string) => {
    const q = query.trim();
    if (!q) {
      inputRef.current?.focus();
      return;
    }
    setIsSearchOpen(false);
    router.push(`/discover?q=${encodeURIComponent(q)}`);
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
    '@type': 'WebPage',
    name: 'UHDMovies – Watch Movies & TV Shows Online Free in HD & Dual Audio',
    url: 'https://uhdmovie.site/',
    description:
      'Watch UHD Movies Online, including Dual Audio Movies and TV Shows with Hindi, Tamil, Telugu, Kannada, Malayalam and English audio options.',
    mainEntity: {
      '@type': 'Article',
      headline: 'Watch Movies & TV Shows Online Free in HD & Dual Audio on UHDMovies',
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
  };

  return (
    <div className="flex-grow flex flex-col bg-[#111111] text-gray-200">
      <SEO
        description="Watch UHD Movies Online, including Dual Audio Movies and TV Shows with Hindi, Tamil, Telugu, Kannada, Malayalam and English audio options."
        keywords={[
          'UHDMovies',
          'watch movies online free',
          'dual audio movies',
          'free movie streaming websites',
          'HD movies online',
          'TV shows free streaming',
          'Hindi Tamil Telugu Kannada Malayalam English movies',
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />

      {/* Cinematic Hero Banner */}
      <section className="relative w-full border-b border-white/10">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <Image
            src={heroCinemaCollage}
            alt="UHDMovies Cinema Backdrop"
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

          <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight text-balance max-w-2xl mb-6">
            Watch UHD Movies &amp; Dual Audio TV Shows Online Free
          </h1>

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
                  onSelectAndOpen(item);
                } else {
                  handleSearchCommit(searchQuery);
                }
              }}
              className="flex items-center w-full bg-white rounded-md shadow-2xl overflow-hidden border border-white/20 focus-within:ring-2 focus-within:ring-green-500"
            >
              <input
                ref={inputRef}
                type="text"
                enterKeyHint="search"
                aria-label="Enter keywords to search movies and TV shows"
                placeholder="Enter keywords..."
                value={searchQuery}
                onChange={(e) => {
                  ensureCatalogLoaded();
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => {
                  ensureCatalogLoaded();
                  if (searchQuery.trim().length > 0) setIsSearchOpen(true);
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
                className="flex-1 min-w-0 bg-transparent text-gray-900 placeholder-gray-500 px-4 sm:px-5 py-3.5 text-sm sm:text-base focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="p-2 text-gray-500 hover:text-gray-900 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search catalog"
                className="bg-green-600 hover:bg-green-500 text-white px-5 sm:px-7 py-3.5 min-h-[48px] flex items-center justify-center gap-2 font-bold text-sm transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                <span className="hidden sm:inline">Search</span>
              </button>
            </form>

            {isSearchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#161618] border border-[#2e2e32] rounded-xl shadow-2xl overflow-hidden z-50 text-left">
                <div className="p-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#2a2a2a]">
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
                      <Sparkles className="w-3.5 h-3.5 text-green-500" aria-hidden="true" />
                      <span>Movie &amp; TV Title Suggestions</span>
                    </div>
                    {isRemoteSearching ? (
                      <span className="text-[11px] text-gray-400">Searching catalog...</span>
                    ) : (
                      titleSuggestions.length > 0 && (
                        <span className="text-[11px] text-gray-400">
                          {titleSuggestions.length} matches
                        </span>
                      )
                    )}
                  </div>

                  {titleSuggestions.length > 0 ? (
                    <div className="flex flex-col gap-1">
                      {titleSuggestions.map((item, index) => {
                        const isSelected = selectedIndex === index;
                        return (
                          <div
                            key={`landing-sug-${item.id}`}
                            className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-green-600/20 text-white ring-1 ring-green-500/50'
                                : 'hover:bg-[#222222] text-gray-300 hover:text-white'
                            }`}
                            onClick={() => onSelectAndOpen(item)}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="relative w-8 h-11 rounded overflow-hidden bg-[#222222] shrink-0 flex items-center justify-center">
                                {isOptimizableImageSrc(optimizeImageUrl(item.imageUrl, 'thumb')) ? (
                                  <Image
                                    src={optimizeImageUrl(item.imageUrl, 'thumb')}
                                    alt={item.title}
                                    width={32}
                                    height={44}
                                    sizes="32px"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : item.type === 'MOVIE' ? (
                                  <Film className="w-4 h-4 text-gray-400" aria-hidden="true" />
                                ) : (
                                  <Tv className="w-4 h-4 text-gray-400" aria-hidden="true" />
                                )}
                              </div>
                              <div className="truncate min-w-0 flex-1">
                                <span className="text-sm font-semibold truncate block">
                                  <HighlightMatch text={item.title} highlight={searchQuery} />
                                </span>
                                <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                                  <span>{item.type}</span>
                                  {item.year && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">{item.year}</span>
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
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label={`Fill ${item.title} into search`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSearchQuery(item.title);
                              }}
                              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white shrink-0 ml-2"
                            >
                              <ArrowUpLeft className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleSearchCommit(searchQuery)}
                        className="w-full py-2.5 px-3 bg-[#222222] hover:bg-green-600 hover:text-white text-gray-200 text-xs font-bold rounded-lg flex items-center justify-between transition-colors mt-2 cursor-pointer"
                      >
                        <span>See all results for &ldquo;{searchQuery}&rdquo;</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-gray-400 text-sm">
                      <p className="mb-2">No titles match &ldquo;{searchQuery}&rdquo;</p>
                      <button
                        type="button"
                        onClick={() => handleSearchCommit(searchQuery)}
                        className="text-xs text-green-400 hover:text-green-300 underline font-semibold cursor-pointer"
                      >
                        Search full catalog on Discover &rarr;
                      </button>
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
          href="/home"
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
            Watch Movies Online Free
          </h2>
          <p>
            UHDMovies is your free online movie and TV series discovery hub. Enjoy instant access
            without registration to thousands of popular movies and full TV series at zero cost.
            Our catalog spans genres like Sci-Fi, Action, Comedy, Romance, Thriller, and Drama,
            and is refreshed regularly by our curation team so you never miss trending releases,
            dual-audio hits, or theatrical blockbusters in 4K UHD and 1080p HD.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Watch Free Movies with Nothing Required
          </h2>
          <p>
            UHDMovies delivers crisp HD and 4K streaming without subscriptions, credit cards, or
            mandatory sign-ups. Alongside English originals, our library emphasizes Dual Audio and
            Multi Audio options including Hindi, Tamil, Telugu, Kannada, and Malayalam tracks. If
            you prefer subtitles, multi-language subtitle support makes every screening accessible
            from the very first click.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            What is UHDMovies?
          </h2>
          <p>
            UHDMovies is built for viewers who want to binge-watch TV shows and stream full-length
            movies online anytime, anywhere. Free, fast, and accessible with no hidden fees or
            complicated hoops, UHDMovies combines high-bitrate video mirrors with organized
            collections, genre filters, and cast pages so finding your next watch takes seconds.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Is UHDMovies the Best Site to Stream Movies and Series?
          </h2>
          <p>
            For years, older portals like 123movies or Putlocker dominated free streaming until
            countless clones and broken mirrors made browsing frustrating and risky. UHDMovies
            solves that gap with a fast, modern catalog, verified playback servers, clean search
            suggestions, and daily updates—giving movie fans a dependable home to watch online at
            ease.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Is it Illegal to Use UHDMovies?
          </h2>
          <p>
            Copyright rules and streaming regulations vary depending on where you live. UHDMovies
            does not host media files directly on its own servers and instead indexes publicly
            available third-party streams. Always check local guidelines in your region and
            consider using a trusted VPN for added privacy when browsing online.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Is UHDMovies Safe?
          </h2>
          <p>
            Online safety matters most when visiting streaming websites. Avoid suspicious pop-up
            sites that ask for software downloads, payment details, or mandatory account
            registrations. On UHDMovies, you can browse cleanly without creating an account, and
            pairing your browser with a reputable ad-blocker and VPN keeps your viewing session
            private.
          </p>
          <p className="text-gray-200 font-medium">
            In addition to fast access, UHDMovies focuses on delivering:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-gray-300">
            <li>Real multi-HD and 4K UHD playback resolutions.</li>
            <li>Dual Audio &amp; Multi Audio tracks plus multi-language subtitles.</li>
            <li>Reliable backup servers for uninterrupted streaming.</li>
            <li>Fast daily catalog updates for new releases and trending series.</li>
            <li>Clean, distraction-free, dark cinema user interface.</li>
            <li>Mobile-friendly layout and seamless large-screen playback.</li>
            <li>No mandatory sign-up or subscription paywalls.</li>
            <li>Curated franchises, actor filmographies, and genre discovery filters.</li>
          </ul>
        </section>

        {/* Curated List 1 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Top Good Movies to Watch (Netflix Classics &amp; Thrillers)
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

        {/* Curated List 2 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            What Movies to Watch on Hulu &amp; Fan Favorites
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

        {/* Curated List 3 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Some Good Movies to Watch on UHDMovies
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

        {/* Curated List 4 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Good Movies to Watch on Halloween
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
              <MovieSearchLink title="Edward Scissorhands" />: Tim Burton&apos;s poignant dark
              fantasy blends gothic charm, suburban satire, and heartfelt romance.
            </li>
            <li>
              <MovieSearchLink title="A Quiet Place" />: Tense, inventive, and emotionally grounded,
              this modern horror standout turns every whisper into life-or-death suspense.
            </li>
            <li>
              <MovieSearchLink title="It" />: The 2017 adaptation of Stephen King&apos;s classic
              novel delivers memorable scares alongside a nostalgic coming-of-age bond.
            </li>
            <li>
              <MovieSearchLink title="Coraline" />: Stop-motion artistry meets spine-tingling dark
              fantasy in a hauntingly imaginative adventure for older kids and adults alike.
            </li>
          </ol>
        </section>

        {/* Curated List 5 */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Good Movies to Watch on Christmas
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-gray-300">
            <li>
              <MovieSearchLink title="Love Actually" />: Richard Curtis&apos;s beloved ensemble
              holiday classic weaves together ten interlocking London romances in the weeks leading
              up to Christmas.
            </li>
            <li>
              <MovieSearchLink title="Home Alone" />: Macaulay Culkin shines as resourceful Kevin
              McCallister defending his family home with unforgettable booby traps and holiday slapstick.
            </li>
            <li>
              <MovieSearchLink title="Carol" />: Cate Blanchett and Rooney Mara headline Todd
              Haynes&apos;s exquisitely photographed 1950s winter romance set in holiday-lit New York.
            </li>
            <li>
              <MovieSearchLink title="The Nightmare Before Christmas" />: Jack Skellington&apos;s
              misguided takeover of Christmas Town blends spooky whimsy with iconic musical numbers.
            </li>
            <li>
              <MovieSearchLink title="While You Were Sleeping" />: Sandra Bullock charms in this
              cozy winter romantic comedy full of holiday warmth and mistaken identity.
            </li>
          </ol>
        </section>
      </article>

      {/* Bottom Primary CTA Button */}
      <div className="flex justify-center pt-4 pb-12 px-4">
        <Link
          href="/home"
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
