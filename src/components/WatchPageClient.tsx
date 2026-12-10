'use client';

import React from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import WatchView from '../views/WatchView';
import { useAppContext } from './MediaContext';
import { hydrateSiteSettingsCache, type SiteSettings } from '../firebase';
import type { MediaItem } from '../types';
import { matchesMediaRouteIdentifier } from '../lib/media-url';

export function WatchPageClient({
  initialItem = null,
  initialSettings,
}: {
  initialItem?: MediaItem | null;
  initialSettings?: SiteSettings;
}) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const params = useParams<{ id?: string }>();
  const routeId = params?.id;
  const { selectedMedia } = useAppContext();

  if (initialSettings) {
    hydrateSiteSettingsCache(initialSettings);
  }

  const expectedType: 'MOVIE' | 'TV' | undefined = pathname.startsWith('/tv/')
    ? 'TV'
    : pathname.startsWith('/movie/')
      ? 'MOVIE'
      : undefined;

  const selectedMatchesRoute = Boolean(
    selectedMedia &&
      routeId &&
      matchesMediaRouteIdentifier(selectedMedia, routeId, expectedType)
  );

  const resolvedItem =
    initialItem && !initialItem._isSummary
      ? initialItem
      : selectedMatchesRoute && selectedMedia && !selectedMedia._isSummary
        ? selectedMedia
        : initialItem || (selectedMatchesRoute ? selectedMedia : null);

  return (
    <WatchView
      item={resolvedItem}
      initialSettings={initialSettings}
      onBack={() => router.back()}
    />
  );
}
