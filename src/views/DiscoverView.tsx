import MovieCard from '../components/MovieCard';
import SectionHeader from '../components/SectionHeader';
import { discoverMovies } from '../data';
import { MediaItem } from '../types';

interface DiscoverViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

export default function DiscoverView({ onSelectMedia, customMedia = [] }: DiscoverViewProps) {
  const combinedMovies = [...customMedia.filter(m => m.type === 'MOVIE'), ...discoverMovies];
  
  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full">
      {/* Hero Sliders mapped to match Image 5 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        
        {/* Left Slider */}
        <div className="relative rounded-2xl overflow-hidden aspect-[21/9] md:aspect-[16/9] lg:aspect-[21/9] bg-gray-900 group cursor-pointer">
          <img src="https://picsum.photos/seed/hero1/800/400" alt="Avatar" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent"></div>
          
          <div className="absolute top-1/2 left-4 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <svg className="w-4 h-4 text-white rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 5l7 7-7 7"/></svg>
          </div>

          <div className="absolute inset-x-6 bottom-6 flex flex-col justify-end">
             <h2 className="text-3xl font-bold text-white mb-2 drop-shadow-md">Avatar: Fire and Ash</h2>
             <div className="flex flex-wrap items-center gap-3 text-sm text-gray-300 font-medium mb-3">
               <span className="border border-gray-600 px-1 rounded text-xs">IMDb</span> 7.3
               <span>•</span>
               <span><span className="text-gray-400">Genre:</span> Adventure, Fantasy, Sci-Fi</span>
               <span>•</span>
               <span><span className="text-gray-400">Duration:</span> 3h 18min</span>
             </div>
             <p className="text-gray-400 text-sm line-clamp-2 max-w-lg mb-4">
               After the brutal war with the RDA and the heartbreaking loss of their son, Jake Sully and Neytiri find themselves confronted with a fresh...
             </p>
             <button className="self-end bg-red-700/80 hover:bg-red-700/100 backdrop-blur text-white px-6 py-2 rounded flex items-center gap-2 font-semibold transition-colors mt-auto">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> Watch Now
             </button>
          </div>
        </div>

        {/* Right Slider */}
        <div className="relative rounded-2xl overflow-hidden aspect-[21/9] md:aspect-[16/9] lg:aspect-[21/9] bg-gray-900 group cursor-pointer">
          <img src="https://picsum.photos/seed/hero2/800/400" alt="Send Help" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent"></div>
          
          <div className="absolute top-1/2 right-4 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 5l7 7-7 7"/></svg>
          </div>

          <div className="absolute inset-x-6 bottom-6 flex flex-col justify-end">
             <h2 className="text-3xl font-bold text-white mb-2 drop-shadow-md">Send Help</h2>
             <div className="flex flex-wrap items-center gap-3 text-sm text-gray-300 font-medium mb-3">
               <span className="border border-gray-600 px-1 rounded text-xs">IMDb</span> 6.8
               <span>•</span>
               <span><span className="text-gray-400">Genre:</span> Comedy, Horror, Thriller</span>
               <span>•</span>
               <span><span className="text-gray-400">Duration:</span> 1h 53min</span>
             </div>
             <p className="text-gray-400 text-sm line-clamp-2 max-w-lg mb-4">
               Two colleagues find themselves marooned on a deserted island, the sole survivors of a catastrophic plane crash. Isolated from the worl...
             </p>
             <button className="self-end bg-red-700/80 hover:bg-red-700/100 backdrop-blur text-white px-6 py-2 rounded flex items-center gap-2 font-semibold transition-colors mt-auto">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> Watch Now
             </button>
          </div>
        </div>

      </div>

      <SectionHeader title="Movies" />
      
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {combinedMovies.slice(0, 12).map(movie => (
          <MovieCard key={movie.id} item={movie} onClick={() => onSelectMedia(movie)} />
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
