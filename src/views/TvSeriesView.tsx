import { ChevronDown } from "lucide-react";
import { useState, useMemo } from "react";
import SectionHeader from "../components/SectionHeader";
import MovieCard from "../components/MovieCard";
import HeroCarousel from "../components/HeroCarousel";
import { MediaItem } from "../types";
import { useTranslation } from "react-i18next";
import PageSearchBar from "../components/PageSearchBar";
import SEO from "../components/SEO";

interface TvSeriesViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  hasMore?: boolean;
  loadMore?: () => void;
  loadingMore?: boolean;
}

export default function TvSeriesView({
  onSelectMedia,
  customMedia = [],
  hasMore,
  loadMore,
  loadingMore,
}: TvSeriesViewProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [quality, setQuality] = useState("All");
  const [genre, setGenre] = useState("All");
  const [year, setYear] = useState("All");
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
  const years = ["All", "2026", "2025", "2024", "2019", "2005"];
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

  const combined = [...customMedia.filter((m) => m.type === "TV")];

  const filteredTv = useMemo(() => {
    return combined.filter((tv) => {
      if (searchTerm && !tv.title.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (quality !== "All" && tv.quality !== quality) return false;
      if (genre !== "All") {
        const itemGenres = tv.genres && tv.genres.length > 0 
          ? tv.genres 
          : (tv.genre ? tv.genre.split(',').map(g => g.trim()) : []);
        if (!itemGenres.includes(genre)) return false;
      }
      if (year !== "All" && tv.year !== year) return false;
      if (country !== "All" && tv.country !== country) return false;
      if (parseFloat(tv.rating as string) < rating) return false;
      return true;
    });
  }, [combined, searchTerm, quality, genre, year, rating, country, network]);

  // Reset page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchTerm, quality, genre, year, rating, country, network]);

  const totalPages = Math.ceil(filteredTv.length / itemsPerPage);
  const currentTv = filteredTv.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectClassName =
    "w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-300 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

  // Use featured/trending for hero slider, fallback to top 10
  let heroItems = combined.filter((m) => m.featured || m.trending);
  if (heroItems.length < 4) {
    const additional = combined.filter(m => !heroItems.includes(m)).slice(0, 10 - heroItems.length);
    heroItems = [...heroItems, ...additional];
  } else {
    heroItems = heroItems.slice(0, 10);
  }

  const carouselItems = heroItems.map((item) => ({
    ...item,
    heroUrl:
      item.bannerUrl || `https://picsum.photos/seed/herotv${item.id}/1200/500`,
  }));

  const leftItems = carouselItems.filter((_, i) => i % 2 === 0);
  const rightItems = carouselItems.filter((_, i) => i % 2 === 1);

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      <SEO 
        title="Best Free TV & Free Movie Streaming Websites" 
        description="Looking for free online movie streaming sites and TV shows? MovieZen is among the leading free sites to watch movies and TV series in HD."
        keywords={["free movie streaming websites", "free online movie streaming sites", "free sites to watch movies", "watch tv shows online", "free tv series", "fmovies tv", "123movies tv"]}
      />
      <div className="mb-6">
        <h1 className="text-3xl lg:text-4xl font-black text-white tracking-tight">
          Watch Free TV Series Online
        </h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 md:mb-12">
        <PageSearchBar 
          onSelectMedia={onSelectMedia} 
          placeholder={t("nav.search", "Search for movies, TV shows...")}
          defaultLocalSearch={setSearchTerm}
        />
        {leftItems.length > 0 && (
          <div className="hidden md:block">
            <HeroCarousel items={leftItems} onSelectMedia={onSelectMedia} interval={7000} />
          </div>
        )}
        {rightItems.length > 0 && (
          <div className="hidden md:block">
            <HeroCarousel items={rightItems} onSelectMedia={onSelectMedia} interval={8500} />
          </div>
        )}
      </div>

      <SectionHeader title="Latest TV Series" />

      <div className="flex flex-wrap gap-6 mb-10 pb-6 border-b border-[#2a2a2a]">
        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            ALL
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
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            GENRE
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
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            BY YEAR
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
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            IMDB RATING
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
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            COUNTRY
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
          <span className="text-[11px] font-bold text-gray-500 tracking-wider">
            NETWORK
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

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-10">
        {currentTv.length > 0 ? (
          currentTv.map((tv) => (
            <MovieCard
              key={tv.id}
              item={tv}
              onClick={() => onSelectMedia(tv)}
            />
          ))
        ) : (
          <div className="col-span-full flex justify-center py-20 text-gray-500">
            No TV series match the selected filters.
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
