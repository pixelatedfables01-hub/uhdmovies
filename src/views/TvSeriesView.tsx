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
}

export default function TvSeriesView({
  onSelectMedia,
  customMedia = [],
}: TvSeriesViewProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [quality, setQuality] = useState("All");
  const [genre, setGenre] = useState("All");
  const [year, setYear] = useState("All");
  const [rating, setRating] = useState(0);
  const [country, setCountry] = useState("All");
  const [network, setNetwork] = useState("All");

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

  const selectClassName =
    "w-full bg-[#161616] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-300 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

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
        title="Watch Free TV Series Online - Full Episodes HD" 
        description="Watch full episodes of your favorite TV shows online for free in HD. Fast streaming, daily updates of the latest TV series. No account needed."
        keywords={["watch tv shows online", "free tv series", "stream tv shows free", "streaming tv", "fmovies tv", "123movies tv", "putlocker tv series"]}
      />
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

      <div className="flex flex-wrap gap-6 mb-10 pb-6 border-b border-[#222]">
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
              className="w-full accent-yellow-500 h-1 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer"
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
        {filteredTv.length > 0 ? (
          filteredTv.map((tv) => (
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

      {filteredTv.length > 0 && (
        <div className="mt-12 flex justify-center">
          <button className="bg-[#1a1a1a] hover:bg-[#222222] border border-[#333] text-white px-10 py-3 rounded-md font-semibold transition-colors">
            Load More
          </button>
        </div>
      )}
    </div>
  );
}
