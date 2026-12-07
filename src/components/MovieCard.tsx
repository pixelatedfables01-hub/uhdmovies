'use client';

import React, { useState, memo, useRef, useCallback } from "react";
import { Star, Plus, Check, Heart } from "lucide-react";
import { toast } from "react-hot-toast";
import { MediaItem } from "../types";
import { useAppContext } from "./MediaContext";
import { optimizeImageUrl, isOptimizableImageSrc } from "../utils/image";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface MovieCardProps {
  item: MediaItem;
  key?: React.Key;
  onClick?: () => void;
  priority?: boolean;
  isDuplicate?: boolean;
}

function MovieCardBase({ item, onClick, priority = false, isDuplicate = false }: MovieCardProps) {
  const router = useRouter();
  const hasPrefetchedRef = useRef(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isFavoriting, setIsFavoriting] = useState(false);

  const {
    adDirectLink,
    isInWatchlist,
    toggleWatchlistItem,
    isFavorite: checkFavorite,
    toggleFavoriteItem,
  } = useAppContext();

  const isAdded = isInWatchlist(item.id);
  const isFavorite = checkFavorite(item.id);

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsFavoriting(true);
    try {
      const newStatus = await toggleFavoriteItem(item.id);
      if (newStatus) {
        toast.success("Added to favorites!");
      } else {
        toast.success("Removed from favorites");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update favorites. Are you logged in?");
    } finally {
      setIsFavoriting(false);
    }
  };

  const handleToggleWatchlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsAdding(true);
    try {
      const added = await toggleWatchlistItem(item);
      if (added) {
        toast.success(`Saved "${item.title}" to My List!`, {
          icon: '🔖'
        });
      } else {
        toast.success(`Removed "${item.title}" from My List`);
      }
    } catch (error: any) {
      toast.error(error.message || "Please sign in to save titles to your personal Watchlist.");
    } finally {
      setIsAdding(false);
    }
  };

  const urlPath = `/${item.type.toLowerCase() === 'movie' ? 'movie' : 'tv'}/${item.slug || item.id}`;
  const optimizedSrc = optimizeImageUrl(item.imageUrl, "poster");
  const canUseNextImage = isOptimizableImageSrc(optimizedSrc);

  const handlePrefetch = useCallback(() => {
    if (hasPrefetchedRef.current || isDuplicate) return;
    hasPrefetchedRef.current = true;
    router.prefetch(urlPath);
  }, [router, urlPath, isDuplicate]);

  return (
    <Link
      href={urlPath}
      prefetch={false}
      onMouseEnter={handlePrefetch}
      onTouchStart={handlePrefetch}
      tabIndex={isDuplicate ? -1 : undefined}
      className="group cursor-pointer flex flex-col gap-3 relative transition-transform duration-300 hover:scale-[1.03] hover:-translate-y-1 hover:z-10 focus-within:z-10"
      onClick={() => {
        if (adDirectLink) {
          const newWin = window.open(adDirectLink, '_blank');
          if (newWin) {
            newWin.blur();
            window.focus();
          }
        }

        if (onClick) {
          onClick();
        }
      }}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#222222] shadow-[0_4px_10px_rgba(0,0,0,0.5)] border-2 border-transparent group-hover:border-[#2a2a2a]/60">
        {canUseNextImage ? (
          <Image
            src={optimizedSrc}
            alt={`${item.title} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Series'} Poster`}
            fill
            sizes="(max-width: 640px) 150px, (max-width: 1024px) 200px, 240px"
            referrerPolicy="no-referrer"
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-[#1a1a1a]" />
        )}
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {item.isUpcoming && (
          <div className="absolute top-2 left-2 bg-yellow-500 text-black text-[12px] font-black px-2 py-1 rounded-md shadow-[0_4px_12px_rgba(0,0,0,0.5)] z-20">
            UPCOMING
          </div>
        )}

        {item.rating && (
          <div className="absolute top-2 right-2 bg-[#f5c518] text-black text-[12px] px-2 py-1 rounded-md flex items-center shadow-[0_4px_12px_rgba(0,0,0,0.5)] z-20">
            <span className="flex items-center gap-1 font-black">
              <Star className="w-3.5 h-3.5 fill-black text-black" aria-hidden="true" />
              <span className="text-[13px]">{item.rating}</span>
            </span>
          </div>
        )}

        <div className="absolute bottom-2 left-2 right-2 flex justify-between items-end z-20">
          <div className="flex gap-1.5">
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm border ${
                item.quality === "HD"
                  ? "bg-[#1a1a1a] text-white border-white/20"
                  : "bg-[#1a1a1a] text-red-400 border-[#2a2a2a]/50"
              }`}
            >
              {item.quality}
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                item.type === "MOVIE"
                  ? "bg-yellow-500 text-black"
                  : "bg-red-700 text-white"
              }`}
            >
              {item.type}
            </span>
          </div>

          <div className="flex justify-end gap-2 z-20">
            <button
              type="button"
              tabIndex={isDuplicate ? -1 : undefined}
              onClick={handleToggleFavorite}
              disabled={isFavoriting}
              aria-label={isFavorite ? `Remove ${item.title} from Favorites` : `Add ${item.title} to Favorites`}
              title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
              className={`min-w-[28px] min-h-[28px] p-1.5 rounded-md flex items-center justify-center transition-colors ${
                isFavorite
                  ? "bg-red-700 text-white hover:bg-red-600 border border-transparent"
                  : "bg-black/80 text-white hover:bg-[#222222] border border-white/20 hover:border-[#2a2a2a]"
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              tabIndex={isDuplicate ? -1 : undefined}
              onClick={handleToggleWatchlist}
              disabled={isAdding}
              aria-label={isAdded ? `Remove ${item.title} from My List` : `Add ${item.title} to My List`}
              title={isAdded ? "Remove from My List" : "Add to My List"}
              className={`min-w-[28px] min-h-[28px] p-1.5 rounded-md flex items-center justify-center transition-colors ${
                isAdded
                  ? "bg-red-700 text-white hover:bg-red-600 shadow-md shadow-red-950/50 border border-transparent"
                  : "bg-black/80 text-white hover:bg-[#222222] border border-white/20 hover:border-[#2a2a2a]"
              }`}
            >
              {isAdded ? (
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-[15px] font-bold text-white truncate group-hover:text-red-400 transition-colors">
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

const MovieCard = memo(MovieCardBase);
export default MovieCard;
