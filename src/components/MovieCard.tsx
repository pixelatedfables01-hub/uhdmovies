import React, { useState, useEffect } from "react";
import { Star, Plus, Check, Heart, Bookmark } from "lucide-react";
import { toast } from "react-hot-toast";
import { MediaItem } from "../types";
import { toggleFavorite, checkIsFavorite, auth, useSiteSettings, useAuth } from "../firebase";
import { useWatchlist } from "../services/watchlist";
import { prefetchNextRoute } from "../utils/prefetch";
import { Link } from "react-router-dom";

interface MovieCardProps {
  item: MediaItem;
  key?: React.Key;
  onClick?: () => void;
  onSelectMedia?: (item: MediaItem) => void;
  priority?: boolean;
}

export default function MovieCard({ item, onClick, onSelectMedia, priority = false }: MovieCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isFavoriting, setIsFavoriting] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  const { user } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist(user);
  const isAdded = isInWatchlist(item.id);

  const { settings } = useSiteSettings();

  useEffect(() => {
    let isMounted = true;
    const fetchFavoriteStatus = async () => {
      const favorited = await checkIsFavorite(item.id);
      if (isMounted) setIsFavorite(favorited);
    };
    
    fetchFavoriteStatus();
    
    const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchFavoriteStatus();
      } else {
        if (isMounted) setIsFavorite(false);
      }
    });
    
    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [item.id]);

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsFavoriting(true);
    try {
      const newStatus = await toggleFavorite(item.id, isFavorite);
      setIsFavorite(newStatus);
      if (newStatus) {
        toast.success("Added to favorites!");
      } else {
        toast.success("Removed from favorites");
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to update favorites. Are you logged in?");
    } finally {
      setIsFavoriting(false);
    }
  };

  const handleToggleWatchlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation(); // prevent card navigation click

    setIsAdding(true);
    try {
      const added = await toggleWatchlist(item);
      if (added) {
        toast.success(`Saved "${item.title}" to My List!`, {
          icon: '🔖'
        });
      } else {
        toast.success(`Removed "${item.title}" from My List`);
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Please sign in to save titles to your personal Watchlist.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleMouseEnter = () => {
    // Pre-fetch the watch page route
    prefetchNextRoute(`/${item.type.toLowerCase() === 'movie' ? 'movie' : 'tv'}/${item.slug || item.id}`);
  };

  const urlPath = `/${item.type.toLowerCase() === 'movie' ? 'movie' : 'tv'}/${item.slug || item.id}`;

  return (
    <Link
      to={urlPath}
      className="group cursor-pointer flex flex-col gap-3 relative transition-all duration-300 hover:scale-[1.03] hover:-translate-y-1 hover:shadow-[0_20px_40px_-15px_rgba(220,38,38,0.2)] hover:z-10 focus-within:z-10"
      onClick={(e) => {
        // Handle ad popunder
        if (settings?.adDirectLink) {
          const newWin = window.open(settings.adDirectLink, '_blank');
          if (newWin) {
            newWin.blur();
            window.focus();
          }
        }

        if (onClick) {
          onClick();
        }
        if (onSelectMedia) {
          onSelectMedia(item);
        }
      }}
      onMouseEnter={handleMouseEnter}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#222222] shadow-[0_4px_10px_rgba(0,0,0,0.5)] transition-all duration-300 group-hover:shadow-[0_8px_30px_rgb(0,0,0,0.8)] border-2 border-transparent group-hover:border-[#2a2a2a]/60">
        <img
          src={item.imageUrl}
          alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
          width="300"
          height="450"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
        />
        
        {/* Subtle gradient overlay to make things pop on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {/* Upcoming overlay */}
        {item.isUpcoming && (
          <div className="absolute top-2 left-2 bg-yellow-500 text-black text-[12px] font-black px-2 py-1 rounded-md shadow-[0_4px_12px_rgba(0,0,0,0.5)] z-20">
            UPCOMING
          </div>
        )}

        {/* Rating overlay */}
        {item.rating && (
          <div className="absolute top-2 right-2 bg-[#f5c518] text-black text-[12px] px-2 py-1 rounded-md flex items-center shadow-[0_4px_12px_rgba(0,0,0,0.5)] z-20 transition-transform hover:scale-105">
            <span className="flex items-center gap-1 font-black">
              <Star className="w-3.5 h-3.5 fill-black text-black" />
              <span className="text-[13px]">{item.rating}</span>
            </span>
          </div>
        )}

        <div className="absolute bottom-2 left-2 right-2 flex justify-between items-end z-20">
          <div className="flex gap-1.5 transition-opacity">
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm border ${
                item.quality === "HD"
                  ? "bg-[#1a1a1a] text-white border-white/20"
                  : "bg-[#1a1a1a] text-red-600 border-[#2a2a2a]/30"
              }`}
            >
              {item.quality}
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                item.type === "MOVIE"
                  ? "bg-yellow-600 text-black"
                  : "bg-red-700 text-white"
              }`}
            >
              {item.type}
            </span>
          </div>

          <div className="flex justify-end gap-2 z-20">
            <button
              onClick={handleToggleFavorite}
              disabled={isFavoriting}
              className={`p-1.5 rounded-md flex items-center justify-center transition-all ${
                isFavorite
                  ? "bg-red-600/90 text-white hover:bg-red-700 border border-transparent"
                  : "bg-black/80 text-white hover:bg-[#222222] border border-white/20 hover:border-[#2a2a2a]"
              }`}
              title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} />
            </button>
            <button
              onClick={handleToggleWatchlist}
              disabled={isAdding}
              className={`p-1.5 rounded-md flex items-center justify-center transition-all ${
                isAdded
                  ? "bg-red-600/90 text-white hover:bg-red-700 shadow-md shadow-red-950/50 border border-transparent scale-105"
                  : "bg-black/80 text-white hover:bg-[#222222] border border-white/20 hover:border-[#2a2a2a]"
              }`}
              title={isAdded ? "Remove from My List" : "Add to My List"}
            >
              {isAdded ? (
                <Check className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-[15px] font-bold text-white truncate group-hover:text-red-600 transition-colors">
          {item.title}
        </h3>
        <div className="flex justify-between items-center text-[13px] text-gray-400 mt-1">
          <span>{item.year}</span>
          {item.duration && <span>{item.duration}</span>}
        </div>
      </div>
    </Link>
  );
}
