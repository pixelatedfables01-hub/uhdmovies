'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useAppContext } from './MediaContext';
import { HomeSkeleton } from './Skeletons';
import type { MediaItem } from '../types';

const HomeView = dynamic(() => import('../views/HomeView'), {
  loading: () => <HomeSkeleton />,
});

export function HomePageClient({ initialMedia = [] }: { initialMedia?: MediaItem[] }) {
  const router = useRouter();
  const { customMedia, hasMore, loadMore, loadingMore, isAuthoritativeCatalog, handleSelectMedia } = useAppContext();
  return (
    <HomeView
      setCurrentView={(v) => router.push(v === 'landing' ? '/' : `/${v}`)}
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      initialMedia={initialMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
      isAuthoritativeCatalog={isAuthoritativeCatalog}
    />
  );
}
