'use client';

import React, { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAppContext } from './MediaContext';
import HomeView from '../views/HomeView';
import DiscoverView from '../views/DiscoverView';
import MoviesView from '../views/MoviesView';
import TvSeriesView from '../views/TvSeriesView';
import AdminView from '../views/AdminView';
import WatchlistView from '../views/WatchlistView';
import WatchView from '../views/WatchView';
import CollectionsListView from '../views/CollectionsListView';
import CollectionDetailView from '../views/CollectionDetailView';
import ActorView from '../views/ActorView';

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

export function DiscoverPageClient() {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <Suspense
      fallback={
        <div className="flex-grow flex items-center justify-center min-h-[50vh]">
          <div className="w-12 h-12 border-4 border-[#2a2a2a] border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <DiscoverView
        onSelectMedia={handleSelectMedia}
        customMedia={customMedia}
        hasMore={hasMore}
        loadMore={loadMore}
        loadingMore={loadingMore}
      />
    </Suspense>
  );
}

export function MoviesPageClient() {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <MoviesView
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
      hasMore={hasMore}
      loadMore={loadMore}
      loadingMore={loadingMore}
    />
  );
}

export function TvSeriesPageClient() {
  const { customMedia, hasMore, loadMore, loadingMore, handleSelectMedia } = useAppContext();
  return (
    <TvSeriesView
      onSelectMedia={handleSelectMedia}
      customMedia={customMedia}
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

export function WatchPageClient() {
  const router = useRouter();
  const { selectedMedia, handleSelectMedia } = useAppContext();
  return (
    <WatchView
      item={selectedMedia}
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
