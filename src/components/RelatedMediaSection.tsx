'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Tv, Sparkles } from 'lucide-react';
import { MediaItem } from '../types';
import MovieCard from './MovieCard';

export function RelatedMediaSkeleton() {
  return (
    <section
      aria-label="Loading related movies and TV shows"
      className="w-full mt-10 sm:mt-12 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 sm:p-6 md:p-8 animate-pulse"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="h-7 w-56 bg-white/10 rounded-lg" />
        <div className="h-9 w-48 bg-white/5 rounded-lg" />
      </div>
      <div className="flex overflow-x-auto gap-3 pb-2 hide-scrollbar">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="w-[calc((100%-0.75rem)/2)] sm:w-[calc((100%-2.25rem)/4)] md:w-[calc((100%-3.75rem)/6)] lg:w-[calc((100%-5.25rem)/8)] shrink-0 aspect-[2/3] rounded-lg bg-[#222222]"
          />
        ))}
      </div>
    </section>
  );
}

interface RelatedMediaSectionProps {
  items: MediaItem[];
  currentType: 'MOVIE' | 'TV';
  onSelectRelated: (item: MediaItem) => void;
}

export default function RelatedMediaSection({
  items,
  currentType,
  onSelectRelated,
}: RelatedMediaSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'MOVIE' | 'TV'>('ALL');

  const dedupedItems = useMemo(() => {
    const seenIds = new Set<string>();
    const seenCanonical = new Set<string>();
    const out: MediaItem[] = [];
    for (const m of items || []) {
      if (!m?.id || seenIds.has(m.id)) continue;
      const canonical = m.tmdbId
        ? `${m.type}:tmdb:${String(m.tmdbId).trim()}`
        : `${m.type}:title:${String(m.title || '').toLowerCase().trim()}::${String(m.year || '').slice(0, 4)}`;
      if (seenCanonical.has(canonical)) continue;
      seenIds.add(m.id);
      seenCanonical.add(canonical);
      out.push(m);
    }
    return out;
  }, [items]);

  const movieCount = useMemo(() => dedupedItems.filter((m) => m.type === 'MOVIE').length, [dedupedItems]);
  const tvCount = useMemo(() => dedupedItems.filter((m) => m.type === 'TV').length, [dedupedItems]);

  const effectiveFilter =
    activeFilter === 'MOVIE' && movieCount === 0
      ? 'ALL'
      : activeFilter === 'TV' && tvCount === 0
        ? 'ALL'
        : activeFilter;

  const visibleItems = useMemo(() => {
    if (effectiveFilter === 'ALL') return dedupedItems;
    return dedupedItems.filter((m) => m.type === effectiveFilter);
  }, [dedupedItems, effectiveFilter]);

  if (dedupedItems.length === 0) return null;

  const scrollTrack = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.75, 280);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section
      aria-labelledby="related-media-heading"
      className="w-full mt-10 sm:mt-12 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4 sm:p-6 md:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-green-600/15 border border-green-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-green-500" aria-hidden="true" />
          </div>
          <div>
            <h2 id="related-media-heading" className="text-white font-bold text-lg sm:text-xl leading-tight">
              Related Movies &amp; TV Shows
            </h2>
            <p className="text-xs text-gray-400">
              {currentType === 'MOVIE'
                ? 'Recommended movies and series matching this title'
                : 'Similar TV series and movies you may also like'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5">
          {(movieCount > 0 || tvCount > 0) && (
            <div
              role="tablist"
              aria-label="Filter related titles"
              className="inline-flex items-center bg-[#121212] border border-[#2a2a2a] rounded-lg p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveFilter === 'ALL'}
                onClick={() => setActiveFilter('ALL')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  effectiveFilter === 'ALL'
                    ? 'bg-green-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                All ({dedupedItems.length})
              </button>
              {movieCount > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveFilter === 'MOVIE'}
                  onClick={() => setActiveFilter('MOVIE')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    effectiveFilter === 'MOVIE'
                      ? 'bg-green-600 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  Movies ({movieCount})
                </button>
              )}
              {tvCount > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveFilter === 'TV'}
                  onClick={() => setActiveFilter('TV')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    effectiveFilter === 'TV'
                      ? 'bg-green-600 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5" aria-hidden="true" />
                  TV Shows ({tvCount})
                </button>
              )}
            </div>
          )}

          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollTrack('left')}
              aria-label="Scroll related titles left"
              className="w-8 h-8 rounded-lg bg-[#121212] hover:bg-[#252525] border border-[#2a2a2a] text-gray-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack('right')}
              aria-label="Scroll related titles right"
              className="w-8 h-8 rounded-lg bg-[#121212] hover:bg-[#252525] border border-[#2a2a2a] text-gray-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex overflow-x-auto gap-3 pb-2 hide-scrollbar snap-x snap-mandatory"
      >
        {visibleItems.map((relatedItem) => (
          <div
            key={relatedItem.id}
            className="w-[calc((100%-0.75rem)/2)] sm:w-[calc((100%-2.25rem)/4)] md:w-[calc((100%-3.75rem)/6)] lg:w-[calc((100%-5.25rem)/8)] shrink-0 snap-start"
          >
            <MovieCard
              item={relatedItem}
              priority={false}
              onClick={() => onSelectRelated(relatedItem)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
