import MovieCard from "../components/MovieCard";
import SectionHeader from "../components/SectionHeader";
import HeroCarousel from "../components/HeroCarousel";
import { MediaItem } from "../types";

interface DiscoverViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

export default function DiscoverView({
  onSelectMedia,
  customMedia = [],
}: DiscoverViewProps) {
  const combinedMovies = [...customMedia.filter((m) => m.type === "MOVIE")];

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
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {leftItems.length > 0 && (
          <HeroCarousel items={leftItems} onSelectMedia={onSelectMedia} interval={7000} />
        )}
        {rightItems.length > 0 && (
          <div className="hidden md:block">
            <HeroCarousel items={rightItems} onSelectMedia={onSelectMedia} interval={8500} />
          </div>
        )}
      </div>

      <SectionHeader title="Movies" />

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {combinedMovies.slice(0, 12).map((movie) => (
          <MovieCard
            key={movie.id}
            item={movie}
            onClick={() => onSelectMedia(movie)}
          />
        ))}
      </div>

      <div className="mt-12 flex justify-center">
        <button className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#333] text-white px-8 py-3 rounded-md font-semibold transition-colors flex items-center gap-2">
          + View All
        </button>
      </div>
    </div>
  );
}
