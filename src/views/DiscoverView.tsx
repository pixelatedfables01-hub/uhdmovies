'use client';

import { ChevronDown, RotateCcw, Filter, X } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import MovieCard from "../components/MovieCard";
import SectionHeader from "../components/SectionHeader";
import DiscoverHero from "../components/DiscoverHero";
import { MediaItem } from "../types";
import { useTranslation } from "react-i18next";
import { useSearchParams, useRouter } from "next/navigation";
import SEO from "../components/SEO";
import PopularOfWeek from "../components/PopularOfWeek";
import { compareMediaByReleaseDateDesc } from "../firebase";

interface DiscoverViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  hasMore?: boolean;
  loadMore?: () => void;
  loadingMore?: boolean;
}

export default function DiscoverView({
  onSelectMedia,
  customMedia = [],
  hasMore,
  loadMore,
  loadingMore,
}: DiscoverViewProps) {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryParam = searchParams.get('q') || "";
  const genreParam = searchParams.get('genre') || "All";
  const yearParam = searchParams.get('year') || "All";
  
  const [mediaType, setMediaType] = useState<string>("All");
  const [quality, setQuality] = useState("All");
  const [genre, setGenre] = useState(genreParam);
  const [year, setYear] = useState(yearParam);
  const [rating, setRating] = useState(0);
  const [country, setCountry] = useState("All");
  const [network, setNetwork] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 24;

  const genres = [
    "All",
    "Action",
    "Adventure",
    "Animation",
    "Comedy",
    "Crime",
    "Documentary",
    "Drama",
    "Family",
    "Fantasy",
    "Horror",
    "Mystery",
    "Romance",
    "Sci-Fi",
    "Thriller",
    "War",
    "Western"
  ];
  
  const years = ["All", "2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018", "2015", "2010"];
  const countries = [
    "All",
    "USA",
    "UK",
    "Japan",
    "South Korea",
    "France",
    "Germany",
    "India",
    "Canada"
  ];
  const networks = [
    "All",
    "Netflix",
    "Amazon",
    "Disney",
    "HBO Max",
    "Apple TV",
    "Hulu",
    "Paramount"
  ];
  const qualities = ["All", "Ultra HD", "HD", "CAM"];
  const mediaTypes = ["All", "Movies", "TV Series"];

  const hasActiveFilters = 
    mediaType !== "All" ||
    quality !== "All" || 
    genre !== "All" || 
    year !== "All" || 
    rating > 0 || 
    country !== "All" || 
    network !== "All" || 
    Boolean(queryParam);

  const handleResetFilters = () => {
    setMediaType("All");
    setQuality("All");
    setGenre("All");
    setYear("All");
    setRating(0);
    setCountry("All");
    setNetwork("All");
    if (queryParam || genreParam !== "All" || yearParam !== "All") {
      router.push('/discover');
    }
  };

  const filteredMovies = useMemo(() => {
    return customMedia
      .filter((item) => {
        if (item.status === "Draft") return false;
        // Type filter
        if (mediaType === "Movies" && item.type !== "MOVIE") return false;
        if (mediaType === "TV Series" && item.type === "MOVIE") return false;

        // Quality filter
        if (quality !== "All" && item.quality !== quality) return false;

        // Genre filter
        if (genre !== "All") {
          const itemGenres = item.genres && item.genres.length > 0 
            ? item.genres 
            : (item.genre ? item.genre.split(',').map(g => g.trim()) : []);
          if (!itemGenres.some(g => g.toLowerCase() === genre.toLowerCase())) return false;
        }

        // Year filter
        if (year !== "All" && String(item.year) !== year) return false;

        // Country filter
        if (country !== "All" && item.country !== country) return false;

        // Network filter
        if (network !== "All" && item.network !== network) return false;

        // IMDb Rating filter
        if (parseFloat(String(item.rating) || "0") < rating) return false;
        
        // Search query filter
        if (queryParam) {
          const q = queryParam.toLowerCase();
          const titleMatch = item.title?.toLowerCase().includes(q);
          const descMatch = item.description?.toLowerCase().includes(q);
          if (!titleMatch && !descMatch) return false;
        }
        
        return true;
      })
      .sort(compareMediaByReleaseDateDesc);
  }, [mediaType, quality, genre, year, rating, country, network, customMedia, queryParam]);

  // Reset page when any filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [mediaType, quality, genre, year, rating, country, network, queryParam]);

  const totalPages = Math.ceil(filteredMovies.length / itemsPerPage);
  const currentMovies = filteredMovies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectClassName =
    "w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-gray-200 font-medium hover:border-gray-600 focus:outline-none focus:border-red-600/60 appearance-none cursor-pointer transition-colors shadow-inner";

  const heroItems = useMemo(() => {
    return [...customMedia]
      .filter((m) => m.heroUrl || m.bannerUrl || m.imageUrl)
      .slice(0, 5);
  }, [customMedia]);

  const popularItems = useMemo(() => {
    return [...customMedia]
      .sort((a, b) => parseFloat(String(b.rating) || "0") - parseFloat(String(a.rating) || "0"))
      .slice(0, 10);
  }, [customMedia]);

  return (
    <div className="p-4 sm:p-6 md:p-10 max-w-[1600px] mx-auto w-full animate-in fade-in duration-500">
      <SEO 
        title="Discover Free Movie Streaming Websites & Collections" 
        description="Explore the best free online movie streaming sites collections. MovieZen is one of the top free sites to watch movies, offering personalized recommendations."
        keywords={["free movie streaming websites", "free online movie streaming sites", "free sites to watch movies", "discover movies", "trending movies", "top rated tv series", "moviezen discover"]}
      />

      {/* 1. DISCOVER HERO CAROUSEL */}
      {!queryParam && heroItems.length > 0 && (
        <div className="mb-10">
          <DiscoverHero items={heroItems} onSelectMedia={onSelectMedia} />
        </div>
      )}

      {/* Search Header if active */}
      {queryParam && (
        <div className="mb-8 flex items-center justify-between flex-wrap gap-4 bg-[#1a1a1a]/60 border border-white/5 rounded-2xl p-6">
          <div>
            <span className="text-xs uppercase font-bold tracking-widest text-red-500">Search Results</span>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
              "{queryParam}"
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              Found {filteredMovies.length} matching movies and TV shows
            </p>
          </div>
          <button
            onClick={() => router.push('/discover')}
            className="px-4 py-2 bg-[#222222] hover:bg-[#333333] text-gray-300 hover:text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-2 border border-white/10"
          >
            <X className="w-4 h-4" /> Clear Search
          </button>
        </div>
      )}

      {/* 2. POPULAR OF THE WEEK (Shown on standard discover mode) */}
      {!queryParam && popularItems.length > 0 && (
        <div className="mb-10">
          <PopularOfWeek items={popularItems} />
        </div>
      )}

      {/* 3. UNIFIED INTERACTIVE FILTER BAR */}
      <div className="bg-[#141414] border border-[#262626] rounded-2xl p-4 sm:p-6 mb-10 shadow-2xl">
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-red-600" />
            <span className="text-sm font-black uppercase tracking-wider text-white">Filter & Explore</span>
            <span className="text-xs text-gray-500 font-semibold">({filteredMovies.length} Available)</span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="text-xs text-red-500 hover:text-red-400 font-bold flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Type Filter */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
              TYPE
            </span>
            <div className="relative">
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value)}
                className={selectClassName}
              >
                {mediaTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Quality Filter */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
              QUALITY
            </span>
            <div className="relative">
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className={selectClassName}
              >
                {qualities.map((q) => (
                  <option key={q} value={q}>{q === "All" ? "All Qualities" : q}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Genre Filter */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
              GENRE
            </span>
            <div className="relative">
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className={selectClassName}
              >
                {genres.map((g) => (
                  <option key={g} value={g}>{g === "All" ? "All Genres" : g}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Year Filter */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
              BY YEAR
            </span>
            <div className="relative">
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={selectClassName}
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y === "All" ? "All Years" : y}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* IMDb Rating Slider */}
          <div className="flex flex-col gap-1.5 col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase flex justify-between">
              <span>IMDB RATING</span>
              <span className="text-yellow-500 font-bold">{rating > 0 ? `${rating}+` : "Any"}</span>
            </span>
            <div className="h-[42px] flex items-center gap-3 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3">
              <input
                type="range"
                min="0"
                max="10"
                step="0.5"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full accent-yellow-500 h-1.5 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #eab308 ${rating * 10}%, #2a2a2a ${rating * 10}%)`,
                }}
              />
            </div>
          </div>

          {/* Network Filter */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">
              NETWORK
            </span>
            <div className="relative">
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
                className={selectClassName}
              >
                {networks.map((n) => (
                  <option key={n} value={n}>{n === "All" ? "All Networks" : n}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* 4. DISCOVER CATALOG SECTION */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <SectionHeader 
          title={
            queryParam 
              ? `Results for "${queryParam}"`
              : genre !== "All"
              ? `${genre} Titles`
              : mediaType !== "All"
              ? `${mediaType}`
              : t("discover.title", "Explore Catalog")
          } 
        />
        <div className="text-xs text-gray-400 font-medium">
          Showing <span className="text-white font-bold">{currentMovies.length}</span> of <span className="text-white font-bold">{filteredMovies.length}</span> titles
        </div>
      </div>

      {/* 5. MEDIA GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
        {currentMovies.length > 0 ? (
          currentMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              item={movie}
              onClick={() => onSelectMedia(movie)}
            />
          ))
        ) : (
          <div className="col-span-full flex flex-col items-center justify-center py-24 text-center px-4 bg-[#141414] rounded-2xl border border-white/5 my-4">
            <Filter className="w-12 h-12 text-gray-600 mb-4 stroke-1" />
            <h3 className="text-lg font-bold text-white mb-2">No matching movies or series found</h3>
            <p className="text-sm text-gray-400 max-w-md mb-6">
              We couldn't find any titles that match your active filter selections. Try broadening your criteria or resetting filters.
            </p>
            <button
              onClick={handleResetFilters}
              className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-xs uppercase tracking-wider transition-colors shadow-lg shadow-red-600/20"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>

      {/* 6. NUMBERED PAGINATION */}
      {totalPages > 1 && (
        <div className="mt-14 flex justify-center items-center gap-2">
          <button
            onClick={() => paginate(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-4 py-2.5 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#252525] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-semibold text-xs sm:text-sm"
          >
            Previous
          </button>
          
          <div className="flex gap-1.5 overflow-x-auto max-w-[280px] sm:max-w-none scrollbar-hide py-1">
            {Array.from({ length: totalPages }).map((_, index) => {
              const pageNum = index + 1;
              if (
                totalPages > 7 &&
                pageNum !== 1 &&
                pageNum !== totalPages &&
                Math.abs(currentPage - pageNum) > 1
              ) {
                if (Math.abs(currentPage - pageNum) === 2) {
                  return <span key={pageNum} className="w-9 h-9 flex items-center justify-center text-gray-600 text-xs">...</span>;
                }
                return null;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => paginate(pageNum)}
                  className={`flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-lg border text-xs sm:text-sm font-bold transition-all ${
                    currentPage === pageNum
                      ? 'bg-red-600 border-red-500 text-white shadow-lg shadow-red-600/30'
                      : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:bg-[#252525] hover:text-white'
                  } flex items-center justify-center`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => paginate(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-4 py-2.5 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#252525] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-semibold text-xs sm:text-sm"
          >
            Next
          </button>
        </div>
      )}

    </div>
  );
}
