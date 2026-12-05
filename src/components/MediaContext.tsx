'use client';

import React, { createContext, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MediaItem } from '../types';
import { useMediaData, useAuth } from '../firebase';

interface MediaContextValue {
  customMedia: MediaItem[];
  hasMore: boolean;
  loadMore: () => void;
  loadingMore: boolean;
  refreshMedia: () => void;
  selectedMedia: MediaItem | null;
  setSelectedMedia: (item: MediaItem | null) => void;
  handleSelectMedia: (item: MediaItem) => void;
  isLoginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;
  user: any;
  isAdmin: boolean;
  authLoading: boolean;
}

const MediaContext = createContext<MediaContextValue | null>(null);

export function MediaProvider({ children }: { children: React.ReactNode }) {
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  const { data: customMedia, hasMore, loadMore, loadingMore, refresh } = useMediaData();
  const { isAdmin, user, loading: authLoading } = useAuth();
  const router = useRouter();

  const handleSelectMedia = (item: MediaItem) => {
    setSelectedMedia(item);
    router.push(`/${item.type.toLowerCase() === 'movie' ? 'movie' : 'tv'}/${item.slug || item.id}`);
  };

  return (
    <MediaContext.Provider
      value={{
        customMedia,
        hasMore,
        loadMore,
        loadingMore,
        refreshMedia: refresh,
        selectedMedia,
        setSelectedMedia,
        handleSelectMedia,
        isLoginModalOpen,
        setLoginModalOpen,
        user,
        isAdmin,
        authLoading,
      }}
    >
      {children}
    </MediaContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(MediaContext);
  if (!ctx) {
    throw new Error('useAppContext must be used within MediaProvider');
  }
  return ctx;
}
