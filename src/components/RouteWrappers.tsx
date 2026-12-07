'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAppContext } from './MediaContext';
import { hydrateSiteSettingsCache, type SiteSettings } from '../firebase';
import {
  HomeSkeleton,
  CatalogSkeleton,
  AdminSkeleton,
  WatchlistSkeleton,
  WatchSkeleton,
  CollectionsSkeleton,
  ActorSkeleton,
} from './Skeletons';
import type { MediaItem } from '../types';

const HomeView = dynamic(() => import('../views/HomeView'), { loading: () => <HomeSkeleton /> });
const DiscoverView = dynamic(() => import('../views/DiscoverView'), { loading: () => <CatalogSkeleton withHero /> });
const MoviesView = dynamic(() => import('../views/MoviesView'), { loading: () => <CatalogSkeleton withHero /> });
const TvSeriesView = dynamic(() => import('../views/TvSeriesView'), { loading: () => <CatalogSkeleton withHero /> });
const AdminView = dynamic(() => import('../views/AdminView'), { ssr: false, loading: () => <AdminSkeleton /> });
const WatchlistView = dynamic(() => import('../views/WatchlistView'), { ssr: false, loading: () => <WatchlistSkeleton /> });
const WatchView = dynamic(() => import('../views/WatchView'), { loading: () => <WatchSkeleton /> });
const CollectionsListView = dynamic(() => import('../views/CollectionsListView'), { loading: () => <CollectionsSkeleton /> });
const CollectionDetailView = dynamic(() => import('../views/CollectionDetailView'), { loading: () => <CollectionsSkeleton /> });
const ActorView = dynamic(() => import('../views/ActorView'), { loading: () => <ActorSkeleton /> });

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

export function DiscoverPageClient({ initialMedia = [] }: { initialMedia?: MediaItem[] }) {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <DiscoverView
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      initialMedia={initialMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
    />
  );
}

export function MoviesPageClient({ initialMedia = [] }: { initialMedia?: MediaItem[] }) {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <MoviesView
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      initialMedia={initialMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
    />
  );
}

export function TvSeriesPageClient({ initialMedia = [] }: { initialMedia?: MediaItem[] }) {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <TvSeriesView
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      initialMedia={initialMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
    />
  );
}

export function AdminPageClient() {
  const router = useRouter();
  const { authLoading, user, isAdmin, setLoginModalOpen } = useAppContext();

  if (authLoading) {
    return (
      <div className="flex-grow flex items-center justify-center min-h-[50vh]">
        <div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-20 h-20 bg-red-600/10 rounded-full flex items-center justify-center mb-6 border border-red-600/20">
          <ShieldAlert className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-3xl font-bold mb-4 text-white">Admin Access Required</h1>
        <p className="text-gray-400 mb-8 max-w-md">
          Please sign in to your admin account to access the control panel.
        </p>
        <button
          onClick={() => setLoginModalOpen(true)}
          className="px-8 py-3 bg-red-600 rounded text-white hover:bg-red-700 font-semibold transition-colors flex items-center gap-2"
        >
          Sign In to Admin Panel
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <div className="w-20 h-20 bg-red-600/10 rounded-full flex items-center justify-center mb-6 border border-red-600/20">
          <ShieldAlert className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-3xl font-bold mb-4 text-white">Access Denied</h1>
        <p className="text-gray-400 mb-8 max-w-md">
          You do not have permission to view the Admin Dashboard. Only authorized administrators can access this area.
        </p>
        <button
          onClick={() => router.push('/')}
          className="px-8 py-3 bg-[#2a2a2a] rounded text-white hover:bg-[#3a3a3a] font-semibold transition-colors"
        >
          Return to Home
        </button>
      </div>
    );
  }

  return <AdminView />;
}

export function WatchlistPageClient() {
  const { handleSelectMedia, setLoginModalOpen } = useAppContext();
  return (
    <WatchlistView
      onSelectMedia={handleSelectMedia}
      onLoginClick={() => setLoginModalOpen(true)}
    />
  );
}

export function WatchPageClient({
  initialItem = null,
  initialRelated = [],
  initialSettings,
}: {
  initialItem?: MediaItem | null;
  initialRelated?: MediaItem[];
  initialSettings?: SiteSettings;
}) {
  const router = useRouter();
  const { selectedMedia, handleSelectMedia } = useAppContext();
  if (initialSettings) {
    hydrateSiteSettingsCache(initialSettings);
  }
  const resolvedItem =
    selectedMedia &&
    initialItem &&
    (selectedMedia.id === initialItem.id ||
      (selectedMedia.slug && selectedMedia.slug === initialItem.slug)) &&
    selectedMedia._isSummary
      ? initialItem
      : selectedMedia || initialItem;
  return (
    <WatchView
      item={resolvedItem}
      initialRelated={initialRelated}
      initialSettings={initialSettings}
      onBack={() => router.back()}
      onSelectMedia={handleSelectMedia}
    />
  );
}

export function CollectionsListPageClient() {
  const { customMedia, handleSelectMedia } = useAppContext();
  return <CollectionsListView onSelectMedia={handleSelectMedia} customMedia={customMedia} />;
}

export function CollectionDetailPageClient() {
  const { customMedia, handleSelectMedia } = useAppContext();
  return <CollectionDetailView onSelectMedia={handleSelectMedia} customMedia={customMedia} />;
}

export function ActorPageClient() {
  const { customMedia, handleSelectMedia } = useAppContext();
  return <ActorView onSelectMedia={handleSelectMedia} customMedia={customMedia} />;
}
