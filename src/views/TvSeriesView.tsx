import { ChevronDown } from 'lucide-react';
import { useState, useMemo } from 'react';
import SectionHeader from '../components/SectionHeader';
import MovieCard from '../components/MovieCard';
import { latestEpisodes, latestTv } from '../data';
import { MediaItem } from '../types';

interface TvSeriesViewProps {
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

export default function TvSeriesView({ onSelectMedia, customMedia = [] }: TvSeriesViewProps) {
  const [quality, setQuality] = useState('All');
  const [genre, setGenre] = useState('All');
  const [year, setYear] = useState('All');
  const [rating, setRating] = useState(0);
  const [country, setCountry] = useState('All');
  const [network, setNetwork] = useState('All');

  const genres = ['All', 'Action', 'Comedy', 'Drama', 'Romance', 'Sci-Fi', 'Horror', 'Thriller'];
  const years = ['All', '2026', '2025', '2024', '2019', '2005'];
  const countries = ['All', 'USA', 'UK', 'Japan', 'France', 'Germany', 'South Korea'];
  const networks = ['All', 'Netflix', 'Amazon', 'Disney', 'HBO Max', 'Apple TV', 'Hulu'];
  const qualities = ['All', 'HD', 'CAM'];

  const filteredTv = useMemo(() => {
    const combined = [...customMedia.filter(m => m.type === 'TV'), ...latestTv];
    return combined.filter((tv) => {
      if (quality !== 'All' && tv.quality !== quality) return false;
      if (genre !== 'All' && tv.genre !== genre) return false;
      if (year !== 'All' && tv.year !== year) return false;
      if (country !== 'All' && tv.country !== country) return false;
      if (network !== 'All' && tv.network !== network) return false;
      if (parseFloat(tv.rating as string) < rating) return false;
      return true;
    });
  }, [quality, genre, year, rating, country, network]);

  const selectClassName = "w-full bg-[#161616] border border-[#2a2a2a] rounded-md px-4 py-2.5 text-sm text-gray-300 font-medium hover:bg-[#1a1a1a] focus:outline-none appearance-none cursor-pointer";

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto w-full flex-grow">
      
      {/* Hero Sliders (Reused layout from Discover) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        <div className="relative rounded-2xl overflow-hidden aspect-[21/9] bg-gray-900 group cursor-pointer">
          <img src="https://picsum.photos/seed/h3/800/400" alt="Daredevil" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
          <div className="absolute inset-x-6 bottom-6 flex flex-col justify-end">
             <h2 className="text-3xl font-bold text-white mb-2 drop-shadow-md">Daredevil: Born Again</h2>
             <div className="flex flex-wrap items-center gap-3 text-sm text-gray-300 font-medium mb-3">
               <span className="border border-gray-600 px-1 rounded text-xs">IMDb</span> 8.1
               <span>•</span>
               <span><span className="text-gray-400">Genre:</span> Crime, Drama</span>
             </div>
             <p className="text-gray-400 text-sm line-clamp-2 max-w-lg mb-4">
               Blind lawyer Matt Murdock uses his extraordinary senses to fight for justice at his busy law firm. Meanwhile, ex-mob boss Wilson Fisk h...
             </p>
             <button className="self-end bg-red-700/80 hover:bg-red-700/100 text-white px-6 py-2 rounded flex items-center gap-2 font-semibold">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> Watch Now
             </button>
          </div>
        </div>

        <div className="relative rounded-2xl overflow-hidden aspect-[21/9] bg-gray-900 group cursor-pointer">
          <img src="https://picsum.photos/seed/h4/800/400" alt="Knight" className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
          <div className="absolute inset-x-6 bottom-6 flex flex-col justify-end">
             <h2 className="text-3xl font-bold text-white mb-2 drop-shadow-md">A Knight of the Seven Kingdoms</h2>
             <div className="flex flex-wrap items-center gap-3 text-sm text-gray-300 font-medium mb-3">
               <span className="border border-gray-600 px-1 rounded text-xs">IMDb</span> 8.7
               <span>•</span>
               <span><span className="text-gray-400">Genre:</span> Action, Adventure, Drama, Fantasy, Sci-Fi</span>
             </div>
             <p className="text-gray-400 text-sm line-clamp-2 max-w-lg mb-4">
               A hundred years prior to the tales of Game of Thrones, Westeros was traversed by two unexpected heroes: Ser Duncan the Tall, a young...
             </p>
             <button className="self-end bg-red-700/80 hover:bg-red-700/100 text-white px-6 py-2 rounded flex items-center gap-2 font-semibold">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> Watch Now
             </button>
          </div>
        </div>
      </div>

      <SectionHeader title="Latest Episodes" />
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
        {latestEpisodes.map(ep => (
          <div key={ep.id} className="relative group cursor-pointer rounded-xl overflow-hidden aspect-[16/9] bg-gray-900 border border-[#2a2a2a]">
            <img src={ep.imageUrl} alt={ep.showTitle} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
            
            <div className="absolute top-2 left-2 bg-white text-black font-bold text-[10px] px-2 py-0.5 rounded-sm shadow-md">
              {ep.date}
            </div>

            <div className="absolute bottom-3 left-4 right-4">
               <h3 className="text-white font-bold text-sm truncate">{ep.showTitle}</h3>
               <p className="text-gray-400 text-xs truncate mt-0.5">{ep.episodeText}</p>
            </div>
          </div>
        ))}
      </div>
      
      <div className="flex justify-center mb-16">
         <button className="bg-red-700/20 hover:bg-red-700/30 text-red-500 border border-red-900/50 px-6 py-2.5 rounded font-semibold transition-colors">
            Load More Episodes
         </button>
      </div>

      <SectionHeader title="Latest TV Series" />

      <div className="flex flex-wrap gap-6 mb-10 pb-6 border-b border-[#222]">
        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
           <span className="text-[11px] font-bold text-gray-500 tracking-wider">ALL</span>
           <div className="relative">
             <select value={quality} onChange={e => setQuality(e.target.value)} className={selectClassName}>
               {qualities.map(q => <option key={q} value={q}>{q}</option>)}
             </select>
             <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
           </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
           <span className="text-[11px] font-bold text-gray-500 tracking-wider">GENRE</span>
           <div className="relative">
             <select value={genre} onChange={e => setGenre(e.target.value)} className={selectClassName}>
               {genres.map(g => <option key={g} value={g}>{g}</option>)}
             </select>
             <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
           </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
           <span className="text-[11px] font-bold text-gray-500 tracking-wider">BY YEAR</span>
           <div className="relative">
             <select value={year} onChange={e => setYear(e.target.value)} className={selectClassName}>
               {years.map(y => <option key={y} value={y}>{y}</option>)}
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
                min="0" max="10" step="1" 
                value={rating} 
                onChange={e => setRating(Number(e.target.value))}
                className="w-full accent-yellow-500 h-1 bg-[#2a2a2a] rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #eab308 ${rating * 10}%, #2a2a2a ${rating * 10}%)`
                }}
              />
              <span className="text-sm font-bold text-yellow-500 w-6">{rating}+</span>
           </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
           <span className="text-[11px] font-bold text-gray-500 tracking-wider">COUNTRY</span>
           <div className="relative">
             <select value={country} onChange={e => setCountry(e.target.value)} className={selectClassName}>
               {countries.map(c => <option key={c} value={c}>{c}</option>)}
             </select>
             <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
           </div>
        </div>

        <div className="flex flex-col gap-2 min-w-[140px] flex-1 max-w-[200px]">
           <span className="text-[11px] font-bold text-gray-500 tracking-wider">NETWORK</span>
           <div className="relative">
             <select value={network} onChange={e => setNetwork(e.target.value)} className={selectClassName}>
               {networks.map(n => <option key={n} value={n}>{n}</option>)}
             </select>
             <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
           </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-10">
        {filteredTv.length > 0 ? (
          filteredTv.map(tv => (
            <MovieCard key={tv.id} item={tv} onClick={() => onSelectMedia(tv)} />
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
