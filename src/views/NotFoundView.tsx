import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Home, Search, Tv, Film } from 'lucide-react';

export default function NotFoundView() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="flex-grow bg-[#111111] min-h-[80vh] flex flex-col items-center justify-center p-6 text-center pt-24">
      <Helmet>
        <title>404 - Page Not Found | MovieZen</title>
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      <div className="relative mb-8">
        <div className="text-[120px] md:text-[180px] font-black text-transparent bg-clip-text bg-gradient-to-b from-red-600 to-[#111111] leading-none select-none">
          404
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-16 h-16 md:w-24 md:h-24 bg-[#222222] rounded-full flex items-center justify-center animate-pulse shadow-[0_0_30px_rgba(220,38,38,0.5)]">
            <span className="text-white font-black text-2xl md:text-3xl">!?</span>
          </div>
        </div>
      </div>

      <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
        Oops! We lost this page.
      </h1>
      
      <p className="text-gray-400 max-w-md mx-auto mb-10 text-lg">
        The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.
      </p>

      <div className="flex flex-col sm:flex-row gap-4 w-full justify-center max-w-md mx-auto">
        <Link 
          to="/" 
          className="flex-1 bg-red-600 hover:bg-red-500 text-white px-6 py-4 rounded-xl font-bold transition flex items-center justify-center gap-2"
        >
          <Home className="w-5 h-5" />
          Go Home
        </Link>
        <Link 
          to="/discover" 
          className="flex-1 bg-[#1a1a1a] hover:bg-[#2a2a2a] border border-[#2a2a2a] text-white px-6 py-4 rounded-xl font-bold transition flex items-center justify-center gap-2"
        >
          <Search className="w-5 h-5" />
          Discover
        </Link>
      </div>

      <div className="mt-12 flex items-center gap-6 text-gray-500">
        <Link to="/movies" className="hover:text-white transition flex items-center gap-1.5"><Film className="w-4 h-4"/> Movies</Link>
        <span className="w-1 h-1 bg-gray-700 rounded-full"></span>
        <Link to="/tv-series" className="hover:text-white transition flex items-center gap-1.5"><Tv className="w-4 h-4"/> TV Shows</Link>
      </div>
    </div>
  );
}
