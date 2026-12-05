'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAppContext } from './MediaContext';
import HomeView from '../views/HomeView';
import type { MediaItem } from '../types';

export function HomePageClient({ initialMedia = [] }: { initialMedia?: MediaItem[] }) {
  const router = useRouter();
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <HomeView
      setCurrentView={(v) => router.push(v === 'home' ? '/' : `/${v}`)}
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      initialMedia={initialMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
    />
  );
}
