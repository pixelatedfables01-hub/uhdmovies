'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { isOptimizableImageSrc } from '../utils/image';

interface CastMemberProps {
  name: string;
}

const castImageCache = new Map<string, string>();

export default function CastMember({ name }: CastMemberProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(() => castImageCache.get(name) || null);
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (imageUrl) return;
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
  }, [imageUrl]);

  useEffect(() => {
    if (!isVisible || imageUrl) return;
    let mounted = true;
    const fetchImage = async () => {
      try {
        const url = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&titles=${encodeURIComponent(name)}&format=json&pithumbsize=200&origin=*`;
        const response = await fetch(url);
        const data = await response.json();

        if (data && data.query && data.query.pages) {
          const pages = data.query.pages;
          const firstPageId = Object.keys(pages)[0];
          if (firstPageId !== '-1' && pages[firstPageId].thumbnail) {
            const thumb = pages[firstPageId].thumbnail.source;
            castImageCache.set(name, thumb);
            if (mounted) {
              setImageUrl(thumb);
            }
            return;
          }
        }

        const urlActor = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&titles=${encodeURIComponent(name + ' (actor)')}&format=json&pithumbsize=200&origin=*`;
        const responseActor = await fetch(urlActor);
        const dataActor = await responseActor.json();

        if (dataActor && dataActor.query && dataActor.query.pages) {
          const pages = dataActor.query.pages;
          const firstPageId = Object.keys(pages)[0];
          if (firstPageId !== '-1' && pages[firstPageId].thumbnail) {
            const thumb = pages[firstPageId].thumbnail.source;
            castImageCache.set(name, thumb);
            if (mounted) {
              setImageUrl(thumb);
            }
          }
        }
      } catch {
        // Ignore fallback errors silently
      }
    };

    fetchImage();

    return () => {
      mounted = false;
    };
  }, [name, isVisible, imageUrl]);

  const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=128&format=png`;
  const actorHref = `/actor/${encodeURIComponent(name.trim())}`;
  const avatarSrc = imageUrl || fallbackUrl;

  return (
    <Link
      ref={containerRef}
      href={actorHref}
      className="flex flex-col items-center gap-3 shrink-0 group cursor-pointer focus:outline-none"
      title={`View all movies & TV shows with ${name}`}
    >
      <div className="relative w-20 h-20 rounded-full bg-gray-800 overflow-hidden shadow-lg border border-[#2a2a2a] group-hover:border-red-500 transition-all duration-300 group-hover:shadow-[0_0_15px_rgba(220,38,38,0.35)]">
        {isOptimizableImageSrc(avatarSrc) && (
          <Image
            src={avatarSrc}
            alt={name}
            width={80}
            height={80}
            sizes="80px"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        )}
      </div>
      <span className="text-xs font-bold text-white group-hover:text-red-500 transition-colors text-center max-w-[80px] line-clamp-2">
        {name}
      </span>
    </Link>
  );
}
