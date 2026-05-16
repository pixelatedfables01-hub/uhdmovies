import SectionHeader from "../components/SectionHeader";
import MovieCard from "../components/MovieCard";
import HeroCarousel from "../components/HeroCarousel";
import { MediaItem } from "../types";
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import PageSearchBar from "../components/PageSearchBar";
import { ChevronDown } from "lucide-react";
import SEO from "../components/SEO";

interface MoviesViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

const genres = [
  "All", "Action", "Comedy", "Drama", "Romance", "Sci-Fi", "Horror", "Thriller"
];
const qualities = ["All", "HD", "CAM"];
const sortOptions = ["Default", "Title", "Rating", "Year"];

const selectClassName = "w-full bg-[#161616] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-300 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

export default function MoviesView({
  onSelectMedia,
  customMedia = [],
}: MoviesViewProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [genre, setGenre] = useState("All");
  const [quality, setQuality] = useState("All");
  const [sortBy, setSortBy] = useState("Default");

  const combinedMovies = [...customMedia.filter((m) => m.type === "MOVIE")];
  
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

    if (sortBy === "Title") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "Rating") {
      result.sort((a, b) => parseFloat(String(b.rating || "0")) - parseFloat(String(a.rating || "0")));
    } else if (sortBy === "Year") {
      result.sort((a, b) => {
        const yearA = parseInt(String(a.year || "0")) || 0;
        const yearB = parseInt(String(b.year || "0")) || 0;
        return yearB - yearA;
      });
    }

    return result;
  }, [combinedMovies, searchTerm, genre, quality, sortBy]);

  // Use featured movies or trending for hero slider, fallback to top 10
  let heroItems = combinedMovies.filter((m) => m.featured || m.trending);
  if (heroItems.length < 4) {
    const additional = combinedMovies.filter(m => !heroItems.includes(m)).slice(0, 10 - heroItems.length);
    heroItems = [...heroItems, ...additional];
  } else {
    heroItems = heroItems.slice(0, 10);
  }

  // Map bannerUrl to heroUrl for the carousel
  const carouselItems = heroItems.map((item) => ({
    ...item,
    heroUrl:
      item.bannerUrl || `https://picsum.photos/seed/hero${item.id}/1200/500`,
  }));
  
  const leftItems = carouselItems.filter((_, i) => i % 2 === 0);
  const rightItems = carouselItems.filter((_, i) => i % 2 === 1);

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      <SEO 
        title="Watch HD Movies Online Free - No Sign Up" 
        description="Watch the latest movies online for free in 1080p/720p HD. Explore thousands of free movies by genre, year, or popularity with fast streaming links."
        keywords={["watch free movies", "free movies streaming", "123movies", "fmovies", "watch movies online no sign up", "moviezen movies"]}
      />
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 md:mb-12">
        <PageSearchBar 
          onSelectMedia={onSelectMedia} 
          placeholder={t("nav.search", "Search for movies...")}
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

      <div className="flex flex-wrap gap-4 md:gap-6 mb-10 pb-6 border-b border-[#222]">
        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="genre-select" className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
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
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="quality-select" className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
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
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
          <label htmlFor="sort-select" className="text-[11px] font-bold text-gray-500 tracking-wider uppercase">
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
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>
      </div>

      <SectionHeader title={t("movies.latest", "Latest Movies")} />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-10" role="list" aria-label="Movies list">
        {filteredMovies.length > 0 ? (
          filteredMovies.map((movie) => (
            <div key={movie.id} role="listitem">
              <MovieCard
                item={movie}
                onClick={() => onSelectMedia(movie)}
              />
            </div>
          ))
        ) : (
          <div className="col-span-full flex justify-center py-20 text-gray-500" role="status" aria-live="polite">
            {t("movies.no_match", "No movies match the selected filters.")}
          </div>
        )}
      </div>

      {filteredMovies.length > 0 && (
        <div className="mt-12 flex justify-center">
          <button 
            className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#333] text-white px-10 py-3 rounded-md font-semibold transition-colors focus:ring-2 focus:ring-white focus:outline-none"
            aria-label={t("movies.load_more", "Load More")}
          >
            {t("movies.load_more", "Load More")}
          </button>
        </div>
      )}
    </div>
  );
}
