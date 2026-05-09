import { ViewState, MediaItem } from '../types';
import { Search } from 'lucide-react';

interface HomeViewProps {
  setCurrentView: (view: ViewState) => void;
  onSelectMedia: (item: MediaItem) => void;
  customMedia?: MediaItem[];
}

export default function HomeView({ setCurrentView, onSelectMedia, customMedia }: HomeViewProps) {
  return (
    <div className="flex-grow flex flex-col items-center justify-center p-8 bg-[#111111]">
      <div className="flex items-center gap-1 mb-8 scale-150">
        <span className="text-red-600 font-black text-4xl tracking-tighter">RIDO</span>
        <span className="text-white font-black text-4xl tracking-tighter">MOVIES</span>
      </div>

      <h1 className="text-3xl md:text-4xl font-bold text-white mt-4 mb-2 text-center">
        Watch Movies And Series for Free
      </h1>
      <p className="text-gray-400 mb-10 text-center">
        The best option for watching movies online in HD quality
      </p>

      <div className="flex w-full max-w-3xl gap-4 mb-6">
        <div className="flex-grow relative">
          <input 
            type="text" 
            placeholder="Search for movies, TV shows..." 
            className="w-full bg-[#1a1a1a] border border-[#2a2a2a] text-white rounded-full px-6 py-4 focus:outline-none focus:border-red-600 transition-colors"
          />
        </div>
        <button className="bg-red-700 hover:bg-red-600 text-white font-semibold rounded-full px-8 py-4 transition-colors">
          Search
        </button>
      </div>

      <button 
        onClick={() => setCurrentView('discover')}
        className="w-full max-w-3xl bg-red-700/10 hover:bg-red-700/20 text-red-500 border border-red-800/40 rounded-lg py-5 flex items-center justify-center gap-3 font-medium transition-colors"
      >
        <span className="border border-red-500 rounded p-1">
           <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        </span>
        Browse All Content
      </button>
    </div>
  );
}
