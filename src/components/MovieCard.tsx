import React, { useState } from "react";
import { Star, Plus, Check } from "lucide-react";
import { MediaItem } from "../types";
import { saveToWatchlist } from "../firebase";

interface MovieCardProps {
  item: MediaItem;
  key?: React.Key;
  onClick?: () => void;
}

export default function MovieCard({ item, onClick }: MovieCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  const handleAddToWatchlist = async (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent card click

    setIsAdding(true);
    try {
      await saveToWatchlist(item.id);
      setIsAdded(true);
      alert("Added to watchlist!");
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Failed to add to watchlist. Are you logged in?");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div
      className="group cursor-pointer flex flex-col gap-3 transition-opacity hover:opacity-90 relative"
      onClick={onClick}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#222] border-2 border-transparent group-hover:border-red-600 transition-colors duration-300">
        <img
          src={item.imageUrl}
          alt={item.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />

        {/* Rating overlay */}
        <div className="absolute top-2 left-2 bg-[#1a1a1a]/95 text-white text-[11px] px-1.5 py-0.5 rounded flex items-center gap-1 font-bold border border-[#333] z-20 transition-opacity">
          <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />{" "}
          {item.rating}
        </div>

        <div className="absolute bottom-2 left-2 right-2 flex justify-between items-end z-20">
          <div className="flex gap-1.5 transition-opacity">
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm border ${
                item.quality === "HD"
                  ? "bg-[#1a1a1a] text-white border-white/20"
                  : "bg-[#1a1a1a] text-red-500 border-red-500/30"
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

          <button
            onClick={handleAddToWatchlist}
            disabled={isAdding || isAdded}
            className={`p-1.5 rounded-md flex items-center justify-center transition-all ${
              isAdded
                ? "bg-red-600/90 text-white hover:bg-red-600"
                : "bg-black/80 text-white hover:bg-red-600 border border-white/20 hover:border-red-600"
            }`}
            title="Add to Watchlist"
          >
            {isAdded ? (
              <Check className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-[15px] font-bold text-white truncate group-hover:text-red-500 transition-colors">
          {item.title}
        </h3>
        <div className="flex justify-between items-center text-[13px] text-gray-400 mt-1">
          <span>{item.year}</span>
          {item.duration && <span>{item.duration}</span>}
        </div>
      </div>
    </div>
  );
}
