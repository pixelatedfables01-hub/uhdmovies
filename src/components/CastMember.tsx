'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { isOptimizableImageSrc } from '../utils/image';

interface CastMemberProps {
  name: string;
  tmdbId?: string;
  mediaType?: 'MOVIE' | 'TV';
}

const castImageCache = new Map<string, string | null>();
const inFlightRequests = new Map<string, Promise<string | null>>();

function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function fetchActorPhoto(
  cleanName: string,
  tmdbId?: string,
  mediaType?: 'MOVIE' | 'TV'
): Promise<string | null> {
  const cleanTmdb = String(tmdbId || '').trim();
  const key = `${cleanTmdb ? `${mediaType || 'MOVIE'}:${cleanTmdb}:` : ''}${cleanName.toLowerCase()}`;
  if (castImageCache.has(key)) {
    return castImageCache.get(key) ?? null;
  }

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const params = new URLSearchParams({ name: cleanName });
      if (cleanTmdb) {
        params.set('tmdbId', cleanTmdb);
        if (mediaType) params.set('type', mediaType);
      }
      const res = await fetch(`/api/actor-photo?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const url = typeof data?.imageUrl === 'string' && data.imageUrl ? data.imageUrl : null;
        castImageCache.set(key, url);
        return url;
      }
    } catch {
      // Ignore network errors silently
    }
    castImageCache.set(key, null);
    return null;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, promise);
  return promise;
}

export default function CastMember({ name, tmdbId, mediaType }: CastMemberProps) {
  const cleanName = String(name || '').trim();
  const cleanTmdb = String(tmdbId || '').trim();
  const cacheKey = `${cleanTmdb ? `${mediaType || 'MOVIE'}:${cleanTmdb}:` : ''}${cleanName.toLowerCase()}`;
  const hasCachedResult = castImageCache.has(cacheKey);

  const [imageUrl, setImageUrl] = useState<string | null>(() =>
    hasCachedResult ? (castImageCache.get(cacheKey) ?? null) : null
  );
  const [resolved, setResolved] = useState<boolean>(hasCachedResult);
  const [isVisible, setIsVisible] = useState(false);
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const containerRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    setPrimaryFailed(false);
    setFallbackFailed(false);
    if (castImageCache.has(cacheKey)) {
      setImageUrl(castImageCache.get(cacheKey) ?? null);
      setResolved(true);
    } else {
      setImageUrl(null);
      setResolved(false);
    }
  }, [cacheKey]);

  useEffect(() => {
    if (resolved) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [resolved]);

  useEffect(() => {
    if (!isVisible || resolved || !cleanName) return;
    let mounted = true;

    fetchActorPhoto(cleanName, cleanTmdb, mediaType).then((url) => {
      if (mounted) {
        setImageUrl(url);
        setResolved(true);
      }
    });

    return () => {
      mounted = false;
    };
  }, [cleanName, cleanTmdb, mediaType, isVisible, resolved]);

  const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=1f1f1f&color=ffffff&size=128&format=png`;
  const actorHref = `/actor/${encodeURIComponent(cleanName)}`;
  const activeSrc = !primaryFailed && imageUrl ? imageUrl : !fallbackFailed ? fallbackUrl : '';

  return (
    <Link
      ref={containerRef}
      href={actorHref}
      className="flex flex-col items-center gap-3 shrink-0 group cursor-pointer focus:outline-none"
      title={`View all movies & TV shows with ${cleanName}`}
    >
      <div className="relative w-20 h-20 rounded-full bg-[#222222] overflow-hidden shadow-lg border border-[#2a2a2a] group-hover:border-green-500 transition-all duration-300 group-hover:shadow-[0_0_15px_rgba(22, 163, 74,0.35)] flex items-center justify-center">
        {!resolved ? (
          <span className="text-sm font-bold text-gray-400 select-none animate-pulse">
            {getInitials(cleanName)}
          </span>
        ) : activeSrc && isOptimizableImageSrc(activeSrc) ? (
          <Image
            src={activeSrc}
            alt={cleanName}
            width={80}
            height={80}
            sizes="80px"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={() => {
              if (!primaryFailed && imageUrl) {
                setPrimaryFailed(true);
              } else {
                setFallbackFailed(true);
              }
            }}
          />
        ) : (
          <span className="text-sm font-bold text-gray-300 select-none">
            {getInitials(cleanName)}
          </span>
        )}
      </div>
      <span className="text-xs font-bold text-white group-hover:text-green-500 transition-colors text-center max-w-[80px] line-clamp-2">
        {cleanName}
      </span>
    </Link>
  );
}
