import SectionHeader from "../components/SectionHeader";
import MovieCard from "../components/MovieCard";
import HeroCarousel from "../components/HeroCarousel";
import { MediaItem } from "../types";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import PageSearchBar from "../components/PageSearchBar";

interface MoviesViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

export default function MoviesView({
  onSelectMedia,
  customMedia = [],
}: MoviesViewProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  
  const combinedMovies = [...customMedia.filter((m) => m.type === "MOVIE")];
  
  const filteredMovies = combinedMovies.filter(m => 
    m.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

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

      <SectionHeader title="Latest Movies" />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-10">
        {filteredMovies.length > 0 ? (
          filteredMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              item={movie}
              onClick={() => onSelectMedia(movie)}
            />
          ))
        ) : (
          <div className="col-span-full flex justify-center py-20 text-gray-500">
            No movies match the selected filters.
          </div>
        )}
      </div>

      {filteredMovies.length > 0 && (
        <div className="mt-12 flex justify-center">
          <button className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#333] text-white px-10 py-3 rounded-md font-semibold transition-colors">
            Load More
          </button>
        </div>
      )}
    </div>
  );
}
