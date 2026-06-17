import { ChevronDown } from "lucide-react";
import { useState, useMemo } from "react";
import MovieCard from "../components/MovieCard";
import SectionHeader from "../components/SectionHeader";
import DiscoverHero from "../components/DiscoverHero";
import { MediaItem } from "../types";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import SEO from "../components/SEO";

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
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const queryParam = searchParams.get('q') || "";
  
  const [quality, setQuality] = useState("All");
  const [genre, setGenre] = useState(location.state?.genre || "All");
  const [year, setYear] = useState(location.state?.year || "All");
  const [rating, setRating] = useState(0);
  const [country, setCountry] = useState("All");
  const [network, setNetwork] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 24;

  const genres = [
    "All",
    "Action",
    "Comedy",
    "Drama",
    "Romance",
    "Sci-Fi",
    "Horror",
    "Thriller",
  ];
  const years = ["All", "2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2005"];
  const countries = [
    "All",
    "USA",
    "UK",
    "Japan",
    "France",
    "Germany",
    "South Korea",
  ];
  const networks = [
    "All",
    "Netflix",
    "Amazon",
    "Disney",
    "HBO Max",
    "Apple TV",
    "Hulu",
  ];
  const qualities = ["All", "HD", "CAM"];

  const filteredMovies = useMemo(() => {
    // Only search through all customMedia (both movie and tv-series) when there's a search term
    const combined = queryParam ? [...customMedia] : [...customMedia.filter((m) => m.type === "MOVIE")];
    
    return combined.filter((movie) => {
      if (quality !== "All" && movie.quality !== quality) return false;
      if (genre !== "All") {
        const itemGenres = movie.genres && movie.genres.length > 0 
          ? movie.genres 
          : (movie.genre ? movie.genre.split(',').map(g => g.trim()) : []);
        if (!itemGenres.includes(genre)) return false;
      }
      if (year !== "All" && movie.year !== year) return false;
      if (country !== "All" && movie.country !== country) return false;
      if (network !== "All" && movie.network !== network) return false;
      if (parseFloat(movie.rating as string) < rating) return false;
      
      if (queryParam) {
        const titleMatch = movie.title?.toLowerCase().includes(queryParam.toLowerCase());
        const descMatch = movie.description?.toLowerCase().includes(queryParam.toLowerCase());
        if (!titleMatch && !descMatch) return false;
      }
      
      return true;
    });
  }, [quality, genre, year, rating, country, network, customMedia, queryParam]);

  // Reset page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [quality, genre, year, rating, country, network, queryParam]);

  const totalPages = Math.ceil(filteredMovies.length / itemsPerPage);
  const currentMovies = filteredMovies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectClassName =
    "w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-300 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

  const heroItems = useMemo(() => {
    return [...customMedia]
      .filter((m) => m.heroUrl || m.bannerUrl || m.imageUrl)
      .slice(0, 5);
  }, [customMedia]);

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full">
      <SEO 
        title="Discover Free Movie Streaming Websites & Collections" 
        description="Explore the best free online movie streaming sites collections. MovieZen is one of the top free sites to watch movies, offering personalized recommendations."
        keywords={["free movie streaming websites", "free online movie streaming sites", "free sites to watch movies", "discover movies", "trending movies", "top rated tv series", "moviezen discover"]}
      />
      {!queryParam && heroItems.length > 0 && (
        <DiscoverHero items={heroItems} onSelectMedia={onSelectMedia} />
      )}
      <div className="mb-6">
        <h1 className="text-3xl lg:text-4xl font-black text-white tracking-tight">
          {queryParam ? `Search Results for "${queryParam}"` : t("nav.discover", "Discover")}
        </h1>
      </div>
      <div className="flex flex-wrap gap-4 mb-8">
        <div className="relative w-full sm:w-auto flex-1 sm:flex-none">
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-md pl-4 pr-8 py-2 text-sm text-gray-300 font-medium hover:bg-[#222222] appearance-none focus:outline-none cursor-pointer"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === "All" ? t("discover.genre", "Genres") : g}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
        </div>
        <div className="relative w-full sm:w-auto flex-1 sm:flex-none">
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-md pl-4 pr-8 py-2 text-sm text-gray-300 font-medium hover:bg-[#222222] appearance-none focus:outline-none cursor-pointer"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === "All" ? t("discover.year", "Years") : y}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
        </div>
      </div>

      <div className="flex flex-wrap gap-6 mb-10 pb-6 border-b border-[#2a2a2a]">
        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.all", "ALL")}
          </span>
          <div className="relative">
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className={selectClassName}
            >
              {qualities.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.genre", "GENRE")}
          </span>
          <div className="relative">
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className={selectClassName}
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.year", "BY YEAR")}
          </span>
          <div className="relative">
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className={selectClassName}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.rating", "IMDB RATING")}
          </span>
          <div className="h-[42px] flex items-center gap-4 bg-transparent px-2">
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full accent-yellow-500 h-1 bg-[#222222] rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #eab308 ${rating * 10}%, #2a2a2a ${rating * 10}%)`,
              }}
            />
            <span className="text-sm font-bold text-yellow-500 w-6">
              {rating}+
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.country", "COUNTRY")}
          </span>
          <div className="relative">
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className={selectClassName}
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
            {t("discover.network", "NETWORK")}
          </span>
          <div className="relative">
            <select
              value={network}
              onChange={(e) => setNetwork(e.target.value)}
              className={selectClassName}
            >
              {networks.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <SectionHeader title={queryParam ? `Search Results for "${queryParam}"` : t("discover.title", "Discover Movies")} />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {currentMovies.length > 0 ? (
          currentMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              item={movie}
              onClick={() => onSelectMedia(movie)}
            />
          ))
        ) : (
          <div className="col-span-full flex justify-center py-20 text-gray-500">
            {t("discover.no_movies", "No movies match the selected filters.")}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-12 flex justify-center items-center gap-2">
          <button
            onClick={() => paginate(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#222222] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
          >
            Previous
          </button>
          
          <div className="flex gap-1 overflow-x-auto max-w-[200px] sm:max-w-none no-scrollbar">
            {Array.from({ length: totalPages }).map((_, index) => {
              if (
                totalPages > 7 &&
                index !== 0 &&
                index !== totalPages - 1 &&
                Math.abs(currentPage - 1 - index) > 1
              ) {
                if (Math.abs(currentPage - 1 - index) === 2) {
                  return <span key={index} className="w-10 h-10 flex items-center justify-center text-gray-500">...</span>;
                }
                return null;
              }
              return (
                <button
                  key={index}
                  onClick={() => paginate(index + 1)}
                  className={`flex-shrink-0 w-10 h-10 rounded-lg border text-sm font-medium ${
                    currentPage === index + 1
                      ? 'bg-[#222222] border-[#2a2a2a] text-white'
                      : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:bg-[#222222] hover:text-white'
                  } transition-colors flex items-center justify-center`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => paginate(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#222222] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
          >
            Next
          </button>
        </div>
      )}

      {hasMore && loadMore && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="px-6 py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold tracking-wider uppercase disabled:opacity-50 transition-colors shadow-[0_0_15px_rgba(220,38,38,0.3)] hover:shadow-[0_0_25px_rgba(220,38,38,0.5)] flex items-center gap-2"
          >
            {loadingMore ? (
               <>
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                 Loading...
               </>
            ) : "Load More Database Results"}
          </button>
        </div>
      )}
    </div>
  );
}
