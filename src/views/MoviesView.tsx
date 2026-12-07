'use client';

import SectionHeader from "../components/SectionHeader";
import MovieCard from "../components/MovieCard";
import { MediaItem } from "../types";
import { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import PageSearchBar from "../components/PageSearchBar";
import { ChevronDown, Loader2 } from "lucide-react";
import SEO from "../components/SEO";
import { compareMediaByReleaseDateDesc, isMediaRecentlyDeleted } from "../firebase";

const HeroCarousel = dynamic(() => import("../components/HeroCarousel"), {
  loading: () => <div className="w-full h-[280px] sm:h-[360px] rounded-xl bg-[#1a1a1a] border border-white/5 animate-pulse" />,
});
const AdBannerSlot = dynamic(() => import("../components/AdBannerSlot"), { ssr: false });

interface MoviesViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
  initialMedia?: MediaItem[];
  hasMore?: boolean;
  loadMore?: () => void;
  loadingMore?: boolean;
}

const genres = [

  "All", "Action", "Comedy", "Drama", "Romance", "Sci-Fi", "Horror", "Thriller"
];
const qualities = ["All", "HD", "CAM"];
const sortOptions = ["Release Date", "Title", "Rating", "Year"];
const languages = ["All", "English", "Hindi", "Korean", "Chinese", "Japanese", "Thai", "Telugu", "Tamil", "Kannada", "Malayalam"];

const selectClassName = "w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-200 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

export default function MoviesView({
  onSelectMedia,
  customMedia = [],
  initialMedia = [],
  hasMore,
  loadMore,
  loadingMore,
}: MoviesViewProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [genre, setGenre] = useState("All");
  const [quality, setQuality] = useState("All");
  const [sortBy, setSortBy] = useState("Release Date");
  const [language, setLanguage] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 24;

  const catalog = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of initialMedia || []) {
      if (item?.id && !isMediaRecentlyDeleted(item.id)) {
        map.set(item.id, item);
      }
    }
    for (const item of customMedia || []) {
      if (item?.id && !isMediaRecentlyDeleted(item.id)) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }, [customMedia, initialMedia]);
  const combinedMovies = useMemo(
    () => catalog.filter((m) => m.type === "MOVIE" && m.status !== "Draft"),
    [catalog]
  );
  
  const filteredMovies = useMemo(() => {
    let result = combinedMovies.filter(m => 
      m.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (genre !== "All") {
      result = result.filter(m => {
        const itemGenres = m.genres && m.genres.length > 0 
          ? m.genres 
          : (m.genre ? m.genre.split(',').map(g => g.trim()) : []);
        return itemGenres.includes(genre);
      });
    }
    if (quality !== "All") {
      result = result.filter(m => m.quality === quality);
    }
    if (language !== "All") {
      result = result.filter(m => m.language === language);
    }

    if (sortBy === "Title") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "Rating") {
      result.sort((a, b) => parseFloat(String(b.rating || "0")) - parseFloat(String(a.rating || "0")));
    } else {
      result.sort(compareMediaByReleaseDateDesc);
    }

    return result;
  }, [combinedMovies, searchTerm, genre, quality, language, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, genre, quality, sortBy, language]);

  const totalPages = Math.ceil(filteredMovies.length / itemsPerPage);
  const currentMovies = filteredMovies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    if (pageNumber >= totalPages && hasMore && loadMore && !loadingMore) {
      loadMore();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Use featured movies or trending for hero slider, fallback to top 10
  let heroItems = combinedMovies.filter((m) => m.featured || m.trending);
  if (heroItems.length < 4) {
    const additional = combinedMovies.filter(m => !heroItems.includes(m)).slice(0, 10 - heroItems.length);
    heroItems = [...heroItems, ...additional];
  } else {
    heroItems = heroItems.slice(0, 10);
  }

  const carouselItems = heroItems.map((item) => ({
    ...item,
    heroUrl: item.bannerUrl || item.imageUrl,
  }));
  
  const leftItems = carouselItems.filter((_, i) => i % 2 === 0);
  const rightItems = carouselItems.filter((_, i) => i % 2 === 1);

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      <SEO 
        title="Top Free Movie Streaming Websites - Watch HD Movies" 
        description="Discover the best free online movie streaming sites to watch HD movies. MovieZen is one of the top free sites to watch movies without any registration."
        keywords={["free movie streaming websites", "free online movie streaming sites", "free sites to watch movies", "watch free movies", "123movies", "fmovies", "moviezen movies"]}
      />
      
      <div className="mb-6">
        <PageSearchBar 
          onSelectMedia={onSelectMedia} 
          placeholder={t("nav.search", "Search for movies...")}
          defaultLocalSearch={setSearchTerm}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 mb-8 md:mb-12">
        {leftItems.length > 0 && (
          <div className="flex flex-col">
            <HeroCarousel items={leftItems} onSelectMedia={onSelectMedia} interval={7000} />
          </div>
        )}
        {rightItems.length > 0 && (
          <div className="hidden md:flex flex-col">
            <HeroCarousel items={rightItems} onSelectMedia={onSelectMedia} interval={8500} />
          </div>
        )}
      </div>

      <AdBannerSlot slot="header" className="mb-8" />

      <div className="flex flex-wrap gap-4 md:gap-6 mb-10 pb-6 border-b border-[#2a2a2a]">
        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="genre-select" className="text-[11px] font-bold text-gray-300 tracking-wider uppercase">
            {t("discover.genre", "GENRE")}
          </label>
          <div className="relative">
            <select
              id="genre-select"
              aria-label={t("discover.genre", "GENRE")}
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className={selectClassName}
            >
              {genres.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="quality-select" className="text-[11px] font-bold text-gray-300 tracking-wider uppercase">
            {t("discover.quality", "QUALITY")}
          </label>
          <div className="relative">
            <select
              id="quality-select"
              aria-label={t("discover.quality", "QUALITY")}
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className={selectClassName}
            >
              {qualities.map((q) => (
                <option key={q} value={q}>{q}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="sort-select" className="text-[11px] font-bold text-gray-300 tracking-wider uppercase">
            {t("discover.sort", "SORT BY")}
          </label>
          <div className="relative">
            <select
              id="sort-select"
              aria-label={t("discover.sort", "SORT BY")}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={selectClassName}
            >
              {sortOptions.map((s) => (
                <option key={s} value={s}>
                  {s === "Release Date"
                    ? t("movies.sort_release_date", s)
                    : s === "Title"
                    ? t("movies.sort_title", s)
                    : s === "Rating"
                    ? t("movies.sort_rating", s)
                    : s === "Year"
                    ? t("movies.sort_year", s)
                    : s}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto scrollbar-hide mb-8 pb-2 mt-4 snap-x">
        {languages.map((lang) => (
          <button
            type="button"
            key={lang}
            onClick={() => setLanguage(lang)}
            className={`px-5 py-2 rounded-full font-bold text-sm whitespace-nowrap transition-colors snap-start flex-shrink-0 ${
              language === lang
                ? "bg-[#e50914] text-white shadow-[0_0_15px_rgba(229,9,20,0.4)]"
                : "bg-[#1a1a1a] text-gray-300 hover:bg-[#222222] hover:text-white"
            }`}
          >
            {lang}
          </button>
        ))}
      </div>

      <SectionHeader title={t("movies.latest", "Latest Movies")} />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-10" role="list" aria-label="Movies list">
        {currentMovies.length > 0 ? (
          currentMovies.map((movie) => (
            <div key={movie.id} role="listitem">
              <MovieCard
                item={movie}
                onClick={() => onSelectMedia(movie)}
              />
            </div>
          ))
        ) : (
          <div className="col-span-full flex justify-center py-20 text-gray-400" role="status" aria-live="polite">
            {t("movies.no_match", "No movies match the selected filters.")}
          </div>
        )}
      </div>

      <AdBannerSlot slot="inFeed" className="mt-10 mb-2" />

      {totalPages > 1 && (
        <div className="mt-12 flex justify-center items-center gap-2">
          <button
            type="button"
            onClick={() => paginate(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-white hover:bg-[#222222] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
          >
            {t("discover.previous", "Previous")}
          </button>
          
          <div className="flex gap-1 overflow-x-auto max-w-[200px] sm:max-w-none scrollbar-hide">
            {Array.from({ length: totalPages }).map((_, index) => {
              // Simple pagination logic to show limited page numbers
              if (
                totalPages > 7 &&
                index !== 0 &&
                index !== totalPages - 1 &&
                Math.abs(currentPage - 1 - index) > 1
              ) {
                if (Math.abs(currentPage - 1 - index) === 2) {
                  return <span key={index} className="w-10 h-10 flex items-center justify-center text-gray-400">...</span>;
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
            {t("discover.next", "Next")}
          </button>
        </div>
      )}

      {hasMore && loadMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="px-6 py-3 rounded-xl bg-[#1a1a1a] hover:bg-[#252525] border border-[#2a2a2a] text-white font-bold text-xs sm:text-sm transition-colors flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin text-red-500" />}
            {loadingMore ? t("discover.loading_more", "Loading more titles...") : t("movies.load_more", "Load More Movies")}
          </button>
        </div>
      )}

    </div>
  );
}
