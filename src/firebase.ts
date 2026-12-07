'use client';

import { createClient } from '@supabase/supabase-js';
import { useState, useEffect, useCallback, useRef } from 'react';
import type { FirebaseApp } from 'firebase/app';
import type { Firestore, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import type { Auth, User as FirebaseUser } from 'firebase/auth';
import { MediaItem, BlogPost, MovieCollection } from './types';

let firebaseAppPromise: Promise<FirebaseApp> | null = null;
let firestoreDbPromise: Promise<Firestore> | null = null;
let firebaseAuthPromise: Promise<Auth> | null = null;
let cachedFirebaseAuth: Auth | null = null;
let cachedFirebaseUser: FirebaseUser | null = null;

const CLIENT_MEDIA_CACHE_TTL_MS = 5 * 60 * 1000;
const mediaDetailCache = new Map<string, { value: MediaItem | null; expiresAt: number }>();
const inFlightMediaDetailLookups = new Map<string, Promise<MediaItem | null>>();
const relatedMediaCache = new Map<string, { value: MediaItem[]; expiresAt: number }>();
const inFlightRelatedLookups = new Map<string, Promise<MediaItem[]>>();

function getCachedMediaLookup(key: string): MediaItem | null | undefined {
  const entry = mediaDetailCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    mediaDetailCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCachedMediaLookup(key: string, value: MediaItem | null) {
  const expiresAt = Date.now() + CLIENT_MEDIA_CACHE_TTL_MS;
  mediaDetailCache.set(key, { value, expiresAt });
  if (value) {
    if (value.id) {
      mediaDetailCache.set(`id:${value.id}`, { value, expiresAt });
    }
    if (value.slug) {
      mediaDetailCache.set(`slug:${value.slug}`, { value, expiresAt });
    }
  }
}

export function clearMediaClientCache(idOrSlug?: string) {
  if (!idOrSlug) {
    mediaDetailCache.clear();
    relatedMediaCache.clear();
    return;
  }
  mediaDetailCache.delete(`id:${idOrSlug}`);
  mediaDetailCache.delete(`slug:${idOrSlug}`);
  relatedMediaCache.clear();
}

type MediaMutationEvent =
  | { type: 'upsert'; item: MediaItem }
  | { type: 'delete'; id: string };

const recentlyDeletedMediaIds = new Set<string>();
const mediaMutationSubscribers = new Set<(event: MediaMutationEvent) => void>();
let firestoreWriteFallbackFlag = false;
let revalidateTimer: ReturnType<typeof setTimeout> | null = null;

export function isMediaRecentlyDeleted(id?: string): boolean {
  return Boolean(id && recentlyDeletedMediaIds.has(id));
}

function markFirestoreFallbackActive() {
  firestoreWriteFallbackFlag = true;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem('mz_fs_fallback_active', '1');
    } catch {}
  }
}

function isFirestoreFallbackActive(): boolean {
  if (firestoreWriteFallbackFlag) return true;
  if (typeof window !== 'undefined') {
    try {
      return sessionStorage.getItem('mz_fs_fallback_active') === '1';
    } catch {}
  }
  return false;
}

function broadcastMediaMutation(event: MediaMutationEvent) {
  if (event.type === 'delete') {
    recentlyDeletedMediaIds.add(event.id);
  } else if (event.item?.id) {
    recentlyDeletedMediaIds.delete(event.item.id);
  }
  mediaMutationSubscribers.forEach((cb) => cb(event));
}

function triggerMediaCatalogRevalidation() {
  if (typeof window === 'undefined') return;
  if (revalidateTimer) clearTimeout(revalidateTimer);
  revalidateTimer = setTimeout(async () => {
    revalidateTimer = null;
    try {
      const token = await getActiveAuthBearerToken();
      if (!token) return;
      await fetch('/api/media/revalidate', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Non-fatal background cache invalidation
    }
  }, 500);
}

export async function getFirebaseAppLazy(): Promise<FirebaseApp> {
  if (!firebaseAppPromise) {
    firebaseAppPromise = (async () => {
      const [{ initializeApp, getApps, getApp }, configMod] = await Promise.all([
        import('firebase/app'),
        import('../firebase-applet-config.json'),
      ]);
      const firebaseConfig = configMod.default;
      return !getApps().length ? initializeApp(firebaseConfig) : getApp();
    })();
  }
  return firebaseAppPromise;
}

let firestoreConnectionChecked = false;

export async function getFirestoreDbLazy(): Promise<Firestore> {
  if (!firestoreDbPromise) {
    firestoreDbPromise = (async () => {
      const [app, { getFirestore, doc, getDocFromServer }, configMod] = await Promise.all([
        getFirebaseAppLazy(),
        import('firebase/firestore'),
        import('../firebase-applet-config.json'),
      ]);
      const dbInstance = getFirestore(app, configMod.default.firestoreDatabaseId);
      if (!firestoreConnectionChecked && typeof window !== 'undefined') {
        firestoreConnectionChecked = true;
        getDocFromServer(doc(dbInstance, 'test', 'connection')).catch((error: unknown) => {
          if (error instanceof Error && error.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
        });
      }
      return dbInstance;
    })();
  }
  return firestoreDbPromise;
}

export async function getFirebaseAuthLazy(): Promise<Auth> {
  if (!firebaseAuthPromise) {
    firebaseAuthPromise = (async () => {
      const [app, { getAuth }] = await Promise.all([
        getFirebaseAppLazy(),
        import('firebase/auth'),
      ]);
      const authInstance = getAuth(app);
      cachedFirebaseAuth = authInstance;
      cachedFirebaseUser = authInstance.currentUser;
      return authInstance;
    })();
  }
  return firebaseAuthPromise;
}

export function getCurrentFirebaseUser(): FirebaseUser | null {
  return cachedFirebaseAuth?.currentUser || cachedFirebaseUser;
}

export function markAuthSessionHint(hasSession: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (hasSession) {
      localStorage.setItem('moviezen_has_auth', '1');
    } else {
      localStorage.removeItem('moviezen_has_auth');
    }
  } catch {}
}

export function hasLikelyAuthSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem('moviezen_has_auth') === '1') return true;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('sb-') || key.startsWith('firebase:authUser'))) {
        return true;
      }
    }
  } catch {}
  return false;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const currentUser = getCurrentFirebaseUser();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const envSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const envSupabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseUrl = envSupabaseUrl || 'https://haeospomrrhjhkyxyfpq.supabase.co';
const supabaseAnonKey =
  envSupabaseAnonKey ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU';

export const isUsingCustomSupabaseEnv = Boolean(envSupabaseUrl && envSupabaseAnonKey);
const DEAD_PLACEHOLDER_SUPABASE_HOST = 'haeospomrrhjhkyxyfpq.supabase.co';
const hasReachableSupabaseConfig =
  isUsingCustomSupabaseEnv || !supabaseUrl.includes(DEAD_PLACEHOLDER_SUPABASE_HOST);

export const supabaseProjectHost = (() => {
  try {
    return new URL(supabaseUrl).host;
  } catch {
    return supabaseUrl;
  }
})();

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const auth = supabase.auth;
export const db = supabase; // Exported for compatibility
export const storage = supabase.storage;

export interface SupabaseResourceStatus {
  name: string;
  ok: boolean;
  count?: number;
  error?: string;
}

export interface SupabaseDiagnostics {
  connected: boolean;
  host: string;
  usingCustomEnv: boolean;
  checkedAt: string;
  resources: SupabaseResourceStatus[];
}

export async function testSupabaseConnection(): Promise<SupabaseDiagnostics> {
  const tables = ['media', 'collections', 'reports', 'settings'] as const;
  const resources: SupabaseResourceStatus[] = [];

  for (const table of tables) {
    try {
      const { count, error } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true });
      if (error) {
        resources.push({
          name: table,
          ok: false,
          error: error.message || 'Table unavailable or permission denied',
        });
      } else {
        resources.push({
          name: table,
          ok: true,
          count: count ?? 0,
        });
      }
    } catch (err: any) {
      resources.push({
        name: table,
        ok: false,
        error: err?.message || 'Network request failed',
      });
    }
  }

  try {
    const { data, error } = await supabase.storage.from('files').list('', { limit: 1 });
    if (error) {
      resources.push({
        name: 'storage:files',
        ok: false,
        error: error.message || 'Bucket "files" not accessible',
      });
    } else {
      resources.push({
        name: 'storage:files',
        ok: true,
        count: data?.length ?? 0,
      });
    }
  } catch (err: any) {
    resources.push({
      name: 'storage:files',
      ok: false,
      error: err?.message || 'Storage check failed',
    });
  }

  return {
    connected: resources.every((r) => r.ok),
    host: supabaseProjectHost,
    usingCustomEnv: isUsingCustomSupabaseEnv,
    checkedAt: new Date().toISOString(),
    resources,
  };
}

export async function saveFormSubmission(usernameOrEmail: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const { error } = await supabase.from('submissions').insert({
    id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    username_or_email: usernameOrEmail,
    user_id: session?.user?.id || null,
  });
  if (error) {
    console.warn('Supabase saveFormSubmission warning:', error.message);
  }
  return true;
}

export async function saveReport(mediaItemId: string, reason: string, details?: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const userId = session?.user?.id || getCurrentFirebaseUser()?.uid || 'anonymous';

  const { error } = await supabase.from('reports').insert({
    id: `report_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    user_id: userId,
    media_item_id: mediaItemId,
    reason,
    details: details || '',
    status: 'pending',
  });
  if (error) throw error;
  return true;
}

export async function saveToWatchlist(mediaItemId: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const userId = session?.user?.id || getCurrentFirebaseUser()?.uid;
  if (!userId) throw new Error('User must be authenticated to add to watchlist');

  const { error } = await supabase.from('watchlist').upsert({
    id: `wl_${userId}_${mediaItemId}`,
    user_id: userId,
    media_item_id: mediaItemId,
  });
  if (error) throw error;
  return true;
}

export async function toggleFavorite(mediaItemId: string, isFavorited: boolean) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const userId = session?.user?.id || getCurrentFirebaseUser()?.uid;
  if (!userId) throw new Error('User must be authenticated to favorite an item');

  const favoriteId = `fav_${userId}_${mediaItemId}`;

  if (isFavorited) {
    const { error } = await supabase.from('favorites').delete().eq('id', favoriteId);
    if (error) throw error;
    return false;
  } else {
    const { error } = await supabase.from('favorites').upsert({
      id: favoriteId,
      user_id: userId,
      media_item_id: mediaItemId,
    });
    if (error) throw error;
    return true;
  }
}

export async function checkIsFavorite(mediaItemId: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const userId = session?.user?.id || getCurrentFirebaseUser()?.uid;
  if (!userId) return false;

  const favoriteId = `fav_${userId}_${mediaItemId}`;
  const { data } = await supabase.from('favorites').select('id').eq('id', favoriteId).maybeSingle();
  return !!data;
}

export async function fetchFavoriteIds(userId?: string | null): Promise<Set<string>> {
  const activeUserId =
    userId ||
    getCurrentFirebaseUser()?.uid ||
    (hasReachableSupabaseConfig ? (await supabase.auth.getSession()).data.session?.user?.id : undefined);
  if (!activeUserId) return new Set();
  if (hasReachableSupabaseConfig) {
    try {
      const { data, error } = await supabase
        .from('favorites')
        .select('media_item_id')
        .eq('user_id', activeUserId);
      if (!error && data) {
        return new Set(data.map((row: any) => String(row.media_item_id)));
      }
    } catch {}
  }
  try {
    const [dbInstance, { collection, getDocs, query, where }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    const snap = await getDocs(
      query(collection(dbInstance, 'favorites'), where('userId', '==', activeUserId))
    );
    return new Set(snap.docs.map((d) => String(d.data().mediaItemId)));
  } catch {
    return new Set();
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildSupabaseMediaPayload(mediaData: any) {
  const derivedYear =
    mediaData.year ||
    (typeof mediaData.releaseDate === 'string' && mediaData.releaseDate.length >= 4
      ? mediaData.releaseDate.slice(0, 4)
      : '');
  const cleanPlayers = mediaData.players ? stripUndefinedDeep(mediaData.players) : null;
  const cleanDownloads = mediaData.downloads ? stripUndefinedDeep(mediaData.downloads) : null;
  return {
    title: mediaData.title,
    type: mediaData.type || 'MOVIE',
    image_url: mediaData.imageUrl || '',
    rating: mediaData.rating || '',
    year: derivedYear,
    quality: mediaData.quality || 'HD',
    genre: mediaData.genre || (Array.isArray(mediaData.genres) ? mediaData.genres[0] || '' : ''),
    country: mediaData.country || '',
    network: mediaData.network || '',
    description: mediaData.description || '',
    cast_list: Array.isArray(mediaData.cast) ? mediaData.cast : [],
    seasons: Array.isArray(mediaData.seasons) ? stripUndefinedDeep(mediaData.seasons) : [],
    featured: Boolean(mediaData.featured),
    trending: Boolean(mediaData.trending),
    custom_slug: mediaData.slug || '',
    stream_url: mediaData.videoUrl || '',
    banner_url: mediaData.bannerUrl || '',
    downloads: cleanDownloads,
    players: cleanPlayers,
    // Store extended form fields inside the existing `subtitles` JSONB column so both legacy and upgraded schemas persist everything
    subtitles: {
      subtitleUrl: mediaData.subtitleUrl || '',
      subtitle_vtt: mediaData.subtitle_vtt || '',
      trailerUrl: mediaData.trailerUrl || '',
      language: mediaData.language || '',
      duration: mediaData.duration || '',
      releaseDate: mediaData.releaseDate || '',
      genres: Array.isArray(mediaData.genres) ? mediaData.genres : [],
      isUpcoming: Boolean(mediaData.isUpcoming),
      status: mediaData.status || 'Published',
      seoTitle: mediaData.seoTitle || '',
      metaDescription: mediaData.metaDescription || '',
      keywords: Array.isArray(mediaData.keywords) ? mediaData.keywords : [],
      articleBody: mediaData.articleBody || '',
      schemaMarkup: mediaData.schemaMarkup || '',
      tmdbId: mediaData.tmdbId ? String(mediaData.tmdbId).trim() : '',
      bannerUrl: mediaData.bannerUrl || '',
      players: cleanPlayers,
      downloads: cleanDownloads,
    },
  };
}

function isMissingColumnError(err: any): boolean {
  const msg = String(err?.message || err?.details || '').toLowerCase();
  return msg.includes('column') && (msg.includes('schema cache') || msg.includes('does not exist'));
}

function stripOptionalSupabaseColumns(payload: Record<string, any>): Record<string, any> {
  const next = { ...payload };
  delete next.banner_url;
  delete next.downloads;
  delete next.players;
  return next;
}

function buildFirestoreMediaPayload(mediaData: any, id: string, serverTimestampVal?: any) {
  const derivedYear =
    mediaData.year ||
    (typeof mediaData.releaseDate === 'string' && mediaData.releaseDate.length >= 4
      ? mediaData.releaseDate.slice(0, 4)
      : '');
  const genresList = Array.isArray(mediaData.genres) ? mediaData.genres.filter(Boolean) : [];
  const primaryGenre = String(mediaData.genre || genresList[0] || '').slice(0, 50);

  const payload: Record<string, any> = {
    id,
    title: String(mediaData.title || 'Untitled').slice(0, 200),
    type: mediaData.type === 'TV' || mediaData.type === 'TV_SHOW' ? 'TV' : 'MOVIE',
    imageUrl: String(mediaData.imageUrl || '').slice(0, 5000),
    bannerUrl: String(mediaData.bannerUrl || '').slice(0, 5000),
    videoUrl: String(mediaData.videoUrl || '').slice(0, 5000),
    trailerUrl: String(mediaData.trailerUrl || '').trim(),
    tmdbId: mediaData.tmdbId ? String(mediaData.tmdbId).trim() : '',
    subtitleUrl: String(mediaData.subtitleUrl || ''),
    subtitle_vtt: String(mediaData.subtitle_vtt || ''),
    rating: String(mediaData.rating || '').slice(0, 10),
    year: String(derivedYear || '').slice(0, 10),
    releaseDate: String(mediaData.releaseDate || ''),
    quality: String(mediaData.quality || 'HD').slice(0, 10),
    genre: primaryGenre,
    genres: genresList,
    country: String(mediaData.country || '').slice(0, 50),
    network: String(mediaData.network || '').slice(0, 50),
    language: String(mediaData.language || ''),
    description: String(mediaData.description || '').slice(0, 5000),
    duration: String(mediaData.duration || ''),
    cast: Array.isArray(mediaData.cast) ? mediaData.cast.slice(0, 100) : [],
    seasons: Array.isArray(mediaData.seasons) ? mediaData.seasons.slice(0, 50) : [],
    featured: Boolean(mediaData.featured),
    trending: Boolean(mediaData.trending),
    isUpcoming: Boolean(mediaData.isUpcoming),
    status: mediaData.status === 'Draft' ? 'Draft' : 'Published',
    slug: String(mediaData.slug || ''),
    seoTitle: String(mediaData.seoTitle || ''),
    metaDescription: String(mediaData.metaDescription || ''),
    keywords: Array.isArray(mediaData.keywords) ? mediaData.keywords : [],
    articleBody: String(mediaData.articleBody || ''),
    schemaMarkup: String(mediaData.schemaMarkup || ''),
    players: mediaData.players ? stripUndefinedDeep(mediaData.players) : {},
    downloads: mediaData.downloads ? stripUndefinedDeep(mediaData.downloads) : {},
  };

  if (serverTimestampVal !== undefined) {
    payload.createdAt = serverTimestampVal;
  }

  return stripUndefinedDeep(payload);
}

const sessionMediaById = new Map<string, MediaItem>();
const sessionMediaByKey = new Map<string, MediaItem>();
const inFlightMediaSaves = new Map<string, Promise<any>>();

function normalizeMediaType(type?: string): 'MOVIE' | 'TV' {
  return type === 'TV' || type === 'TV_SHOW' ? 'TV' : 'MOVIE';
}

function normalizeDuplicateTitleKey(title?: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getCanonicalMediaIdentityKeys(
  type: string,
  title: string,
  year?: string,
  tmdbId?: string,
  slug?: string
): string[] {
  const normType = normalizeMediaType(type);
  const normTitle = normalizeDuplicateTitleKey(title);
  const normYear = String(year || '').trim().slice(0, 4);
  const cleanTmdb = String(tmdbId || '').trim();
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const keys: string[] = [];
  if (cleanTmdb) keys.push(`${normType}:tmdb:${cleanTmdb}`);
  if (normTitle) keys.push(`${normType}:title:${normTitle}::${normYear}`);
  if (normTitle && !normYear) keys.push(`${normType}:titleonly:${normTitle}`);
  if (cleanSlug) keys.push(`${normType}:slug:${cleanSlug}`);
  return keys;
}

function recordSessionMediaItems(items: MediaItem[]) {
  for (const item of items) {
    if (!item?.id) continue;
    sessionMediaById.set(item.id, item);
    const keys = getCanonicalMediaIdentityKeys(
      item.type,
      item.title,
      item.year,
      item.tmdbId,
      item.slug
    );
    for (const k of keys) {
      sessionMediaByKey.set(k, item);
    }
    const normTitle = normalizeDuplicateTitleKey(item.title);
    if (normTitle) {
      sessionMediaByKey.set(`${normalizeMediaType(item.type)}:titleonly:${normTitle}`, item);
    }
  }
}

export async function findExistingMediaItem(
  type: string,
  title: string,
  year?: string,
  tmdbId?: string,
  slug?: string
): Promise<MediaItem | null> {
  const normType = normalizeMediaType(type);
  const cleanTitle = String(title || '').trim();
  const normTitle = normalizeDuplicateTitleKey(cleanTitle);
  const normYear = String(year || '').trim().slice(0, 4);
  const cleanTmdb = String(tmdbId || '').trim();
  const cleanSlug = String(slug || '').trim();

  // 1. Instant in-memory check (catches items already loaded or saved in this session)
  if (cleanTmdb) {
    const byTmdb = sessionMediaByKey.get(`${normType}:tmdb:${cleanTmdb}`);
    if (byTmdb && !isMediaRecentlyDeleted(byTmdb.id)) return byTmdb;
  }
  if (normTitle) {
    const byTitleYear = sessionMediaByKey.get(`${normType}:title:${normTitle}::${normYear}`);
    if (byTitleYear && !isMediaRecentlyDeleted(byTitleYear.id)) return byTitleYear;
    if (!normYear) {
      const byTitleOnly = sessionMediaByKey.get(`${normType}:titleonly:${normTitle}`);
      if (byTitleOnly && !isMediaRecentlyDeleted(byTitleOnly.id)) return byTitleOnly;
    }
  }
  if (cleanSlug) {
    const bySlug = sessionMediaByKey.get(`${normType}:slug:${cleanSlug.toLowerCase()}`);
    if (bySlug && !isMediaRecentlyDeleted(bySlug.id)) return bySlug;
  }

  // 2. Supabase lookup (single-field filters)
  if (hasReachableSupabaseConfig) {
    try {
      if (cleanTmdb) {
        const { data: tmdbRows } = await supabase
          .from('media')
          .select('*')
          .eq('type', normType)
          .filter('subtitles->>tmdbId', 'eq', cleanTmdb)
          .limit(1);
        if (tmdbRows && tmdbRows[0]) return mapSupabaseMedia(tmdbRows[0]);
      }
      if (cleanTitle) {
        const { data: titleRows } = await supabase
          .from('media')
          .select('*')
          .eq('type', normType)
          .ilike('title', cleanTitle)
          .limit(5);
        const matched = (titleRows || []).find((row: any) => {
          const rowYear = String(row.year || '').trim().slice(0, 4);
          return !normYear || !rowYear || rowYear === normYear;
        });
        if (matched) return mapSupabaseMedia(matched);
      }
      if (cleanSlug) {
        const { data: slugRow } = await supabase
          .from('media')
          .select('*')
          .eq('custom_slug', cleanSlug)
          .eq('type', normType)
          .maybeSingle();
        if (slugRow) return mapSupabaseMedia(slugRow);
      }
    } catch {}
  }

  // 3. Firestore lookup using SINGLE-FIELD queries only (no composite index required)
  try {
    const [dbInstance, { collection, getDocs, query, where, limit }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);

    if (cleanTmdb) {
      const tmdbSnap = await getDocs(
        query(collection(dbInstance, 'media'), where('tmdbId', '==', cleanTmdb), limit(5))
      );
      for (const docSnap of tmdbSnap.docs) {
        const item = mapFirestoreMedia(docSnap.id, docSnap.data());
        if (item.type === normType && !isMediaRecentlyDeleted(item.id)) {
          recordSessionMediaItems([item]);
          return item;
        }
      }
    }

    if (cleanTitle) {
      const titleSnap = await getDocs(
        query(collection(dbInstance, 'media'), where('title', '==', cleanTitle), limit(10))
      );
      for (const docSnap of titleSnap.docs) {
        const item = mapFirestoreMedia(docSnap.id, docSnap.data());
        const itemYear = String(item.year || '').trim().slice(0, 4);
        if (
          item.type === normType &&
          !isMediaRecentlyDeleted(item.id) &&
          (!normYear || !itemYear || itemYear === normYear)
        ) {
          recordSessionMediaItems([item]);
          return item;
        }
      }
    }

    if (cleanSlug) {
      const slugSnap = await getDocs(
        query(collection(dbInstance, 'media'), where('slug', '==', cleanSlug), limit(5))
      );
      for (const docSnap of slugSnap.docs) {
        const item = mapFirestoreMedia(docSnap.id, docSnap.data());
        if (item.type === normType && !isMediaRecentlyDeleted(item.id)) {
          recordSessionMediaItems([item]);
          return item;
        }
      }
    }
  } catch (err: any) {
    console.warn('findExistingMediaItem warning:', err?.message || err);
  }

  return null;
}

export async function saveMediaItem(
  mediaData: any,
  options?: { onDuplicate?: 'throw' | 'skip' | 'update' }
) {
  const normType = normalizeMediaType(mediaData?.type);
  const derivedYear =
    mediaData?.year ||
    (typeof mediaData?.releaseDate === 'string' && mediaData.releaseDate.length >= 4
      ? mediaData.releaseDate.slice(0, 4)
      : '');
  const primaryKey =
    getCanonicalMediaIdentityKeys(
      normType,
      mediaData?.title || '',
      derivedYear,
      mediaData?.tmdbId,
      mediaData?.slug
    )[0] || '';

  if (primaryKey && inFlightMediaSaves.has(primaryKey)) {
    return inFlightMediaSaves.get(primaryKey)!;
  }

  const runSave = async () => {
    const duplicateMode = options?.onDuplicate || 'throw';
    const existing = await findExistingMediaItem(
      normType,
      mediaData?.title || '',
      derivedYear,
      mediaData?.tmdbId,
      mediaData?.slug
    );

    if (existing) {
      if (duplicateMode === 'skip') {
        return existing;
      }
      if (duplicateMode === 'update') {
        const merged = {
          ...existing,
          ...mediaData,
          players: {
            ...(existing.players || {}),
            ...(mediaData?.players || {}),
          },
          seasons:
            Array.isArray(mediaData?.seasons) && mediaData.seasons.length > 0
              ? mediaData.seasons
              : existing.seasons || [],
        };
        await updateMediaItem(existing.id, merged);
        return { ...existing, ...merged, id: existing.id };
      }
      throw new Error(
        `A ${normType === 'MOVIE' ? 'Movie' : 'TV Show'} named "${mediaData?.title || 'this title'}" already exists.`
      );
    }

    clearMediaClientCache();
    const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    if (hasReachableSupabaseConfig) {
      try {
        const payload = buildSupabaseMediaPayload(mediaData);
        let { data, error } = await supabase
          .from('media')
          .insert({ id: mediaId, ...payload })
          .select()
          .single();

        if (error && isMissingColumnError(error)) {
          const retry = await supabase
            .from('media')
            .insert({ id: mediaId, ...stripOptionalSupabaseColumns(payload) })
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error) {
          const saved = data
            ? mapSupabaseMedia(data)
            : mapFirestoreMedia(mediaId, {
                ...buildFirestoreMediaPayload(mediaData, mediaId),
                createdAt: new Date().toISOString(),
              });
          recordSessionMediaItems([saved]);
          broadcastMediaMutation({ type: 'upsert', item: saved });
          triggerMediaCatalogRevalidation();
          return saved;
        }
        markFirestoreFallbackActive();
        console.warn('Supabase saveMediaItem falling back to Firestore:', error.message);
      } catch (err: any) {
        markFirestoreFallbackActive();
        console.warn('Supabase saveMediaItem error, falling back to Firestore:', err?.message || err);
      }
    }

    const [dbInstance, { doc, setDoc, serverTimestamp }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    const firestorePayload = buildFirestoreMediaPayload(mediaData, mediaId, serverTimestamp());
    try {
      await setDoc(doc(dbInstance, 'media', mediaId), firestorePayload);
      const saved = mapFirestoreMedia(mediaId, {
        ...firestorePayload,
        createdAt: new Date().toISOString(),
      });
      recordSessionMediaItems([saved]);
      broadcastMediaMutation({ type: 'upsert', item: saved });
      triggerMediaCatalogRevalidation();
      return saved;
    } catch (err: any) {
      if (getCurrentFirebaseUser()) {
        handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
      }
      throw err;
    }
  };

  const promise = runSave().finally(() => {
    if (primaryKey) inFlightMediaSaves.delete(primaryKey);
  });
  if (primaryKey) inFlightMediaSaves.set(primaryKey, promise);
  return promise;
}

export async function updateMediaItem(mediaId: string, mediaData: any) {
  clearMediaClientCache(mediaId);
  const localUpdatedItem = mapFirestoreMedia(mediaId, {
    ...buildFirestoreMediaPayload(mediaData, mediaId),
    createdAt: mediaData?.createdAt || undefined,
  });

  if (hasReachableSupabaseConfig) {
    try {
      const payload = buildSupabaseMediaPayload(mediaData);
      let { error } = await supabase.from('media').update(payload).eq('id', mediaId);

      if (error && isMissingColumnError(error)) {
        const retry = await supabase
          .from('media')
          .update(stripOptionalSupabaseColumns(payload))
          .eq('id', mediaId);
        error = retry.error;
      }

      if (!error) {
        recordSessionMediaItems([localUpdatedItem]);
        broadcastMediaMutation({ type: 'upsert', item: localUpdatedItem });
        triggerMediaCatalogRevalidation();
        return true;
      }
      markFirestoreFallbackActive();
      console.warn('Supabase updateMediaItem falling back to Firestore:', error.message);
    } catch (err: any) {
      markFirestoreFallbackActive();
      console.warn('Supabase updateMediaItem error, falling back to Firestore:', err?.message || err);
    }
  }

  const [dbInstance, { doc, setDoc }] = await Promise.all([
    getFirestoreDbLazy(),
    import('firebase/firestore'),
  ]);
  const firestorePayload = buildFirestoreMediaPayload(mediaData, mediaId);
  try {
    await setDoc(doc(dbInstance, 'media', mediaId), firestorePayload, { merge: true });
    recordSessionMediaItems([localUpdatedItem]);
    broadcastMediaMutation({ type: 'upsert', item: localUpdatedItem });
    triggerMediaCatalogRevalidation();
    return true;
  } catch (err: any) {
    if (getCurrentFirebaseUser()) {
      handleFirestoreError(err, OperationType.UPDATE, `media/${mediaId}`);
    }
    throw err;
  }
}

export async function deleteMediaItem(mediaId: string) {
  clearMediaClientCache(mediaId);
  let deletedFromSupabase = false;
  if (hasReachableSupabaseConfig) {
    try {
      const { error } = await supabase.from('media').delete().eq('id', mediaId);
      if (!error) {
        deletedFromSupabase = true;
      } else {
        console.warn('Supabase deleteMediaItem falling back to Firestore:', error.message);
      }
    } catch (err: any) {
      console.warn('Supabase deleteMediaItem error, falling back to Firestore:', err?.message || err);
    }
  }

  if (!deletedFromSupabase || isFirestoreFallbackActive()) {
    const [dbInstance, { doc, deleteDoc }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    try {
      await deleteDoc(doc(dbInstance, 'media', mediaId));
    } catch (err: any) {
      if (!deletedFromSupabase) {
        if (getCurrentFirebaseUser()) {
          handleFirestoreError(err, OperationType.DELETE, `media/${mediaId}`);
        }
        throw err;
      }
    }
  }

  const deletedExisting = sessionMediaById.get(mediaId);
  if (deletedExisting) {
    sessionMediaById.delete(mediaId);
    for (const [k, v] of sessionMediaByKey.entries()) {
      if (v.id === mediaId) {
        sessionMediaByKey.delete(k);
      }
    }
  }
  broadcastMediaMutation({ type: 'delete', id: mediaId });
  triggerMediaCatalogRevalidation();
  return true;
}

export async function uploadSubtitleFile(file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `subtitles/${Date.now()}_${safeName}`;
  const { error } = await supabase.storage.from('files').upload(filePath, file, { upsert: true });
  if (error) {
    throw new Error(`Supabase storage upload failed: ${error.message}`);
  }
  return supabase.storage.from('files').getPublicUrl(filePath).data.publicUrl;
}

export async function uploadImageFile(file: File): Promise<string> {
  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'image';
  const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
  const filePath = `images/${Date.now()}_${baseName}.${ext}`;
  const { error } = await supabase.storage.from('files').upload(filePath, file, { upsert: true });
  if (error) {
    throw new Error(`Supabase image upload failed: ${error.message}`);
  }
  return supabase.storage.from('files').getPublicUrl(filePath).data.publicUrl;
}

export interface Report {
  id: string;
  userId: string;
  mediaItemId: string;
  reason: string;
  details: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt: any;
}

export function useReportsData() {
  const [data, setData] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (hasReachableSupabaseConfig) {
        const { data: rows, error: sbError } = await supabase
          .from('reports')
          .select('*')
          .order('created_at', { ascending: false });
        if (sbError) {
          setError(sbError.message);
        } else if (rows) {
          setData(
            rows.map(
              (d) =>
                ({
                  id: d.id,
                  userId: d.user_id,
                  mediaItemId: d.media_item_id,
                  reason: d.reason,
                  details: d.details,
                  status: d.status || 'pending',
                  createdAt: d.created_at,
                }) as Report
            )
          );
        }
      } else {
        const [dbInstance, { collection, getDocs, query, limit }] = await Promise.all([
          getFirestoreDbLazy(),
          import('firebase/firestore'),
        ]);
        const snap = await getDocs(query(collection(dbInstance, 'reports'), limit(100)));
        setData(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: d.userId || '',
              mediaItemId: d.mediaItemId || '',
              reason: d.reason || '',
              details: d.details || '',
              status: d.status || 'pending',
              createdAt: d.createdAt,
            } as Report;
          })
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return { data, loading, error, refresh: fetchReports };
}

export async function updateReportStatus(reportId: string, status: 'pending' | 'reviewed' | 'resolved') {
  const { error } = await supabase.from('reports').update({ status }).eq('id', reportId);
  if (error) throw error;
  return true;
}

export interface SiteSettings {
  adDirectLink?: string;
  telegramLink?: string;
  discordLink?: string;
  facebookLink?: string;
  adBannerHeader?: string;
  adBannerHeaderMobile?: string;
  adBannerWatchTop?: string;
  adBannerWatchTopMobile?: string;
  adBannerWatchBottom?: string;
  adBannerWatchBottomMobile?: string;
  adBannerInFeed?: string;
  adBannerInFeedMobile?: string;
  adBannerFooter?: string;
  adBannerFooterMobile?: string;
  showAdPlaceholders?: boolean;
  [key: string]: any;
}

export function normalizeExternalUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim().slice(0, 1000);
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function sanitizeBannerCode(raw?: string | null): string {
  return String(raw || '').trim().slice(0, 10000);
}

let cachedSiteSettings: SiteSettings | null = null;
let siteSettingsFetchPromise: Promise<SiteSettings> | null = null;
const siteSettingsSubscribers = new Set<(s: SiteSettings) => void>();

async function getActiveAuthBearerToken(): Promise<string | null> {
  try {
    let fbUser = getCurrentFirebaseUser();
    if (!fbUser && typeof window !== 'undefined') {
      const fbAuth = await getFirebaseAuthLazy();
      fbUser = fbAuth.currentUser;
    }
    if (fbUser) {
      return await fbUser.getIdToken();
    }
  } catch {
    // Fallback to Supabase session token below
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      return session.access_token;
    }
  } catch {
    // ignore
  }

  return null;
}

function normalizeSiteSettingsRecord(raw: any): SiteSettings {
  if (!raw || typeof raw !== 'object') return {};
  return {
    adDirectLink: raw.ad_direct_link || raw.adDirectLink || '',
    telegramLink: raw.telegram_link || raw.telegramLink || '',
    discordLink: raw.discord_link || raw.discordLink || '',
    facebookLink: raw.facebook_link || raw.facebookLink || '',
    adBannerHeader: raw.ad_banner_header || raw.adBannerHeader || '',
    adBannerHeaderMobile: raw.ad_banner_header_mobile || raw.adBannerHeaderMobile || '',
    adBannerWatchTop: raw.ad_banner_watch_top || raw.adBannerWatchTop || '',
    adBannerWatchTopMobile: raw.ad_banner_watch_top_mobile || raw.adBannerWatchTopMobile || '',
    adBannerWatchBottom: raw.ad_banner_watch_bottom || raw.adBannerWatchBottom || '',
    adBannerWatchBottomMobile: raw.ad_banner_watch_bottom_mobile || raw.adBannerWatchBottomMobile || '',
    adBannerInFeed: raw.ad_banner_in_feed || raw.adBannerInFeed || '',
    adBannerInFeedMobile: raw.ad_banner_in_feed_mobile || raw.adBannerInFeedMobile || '',
    adBannerFooter: raw.ad_banner_footer || raw.adBannerFooter || '',
    adBannerFooterMobile: raw.ad_banner_footer_mobile || raw.adBannerFooterMobile || '',
    showAdPlaceholders:
      typeof raw.show_ad_placeholders === 'boolean'
        ? raw.show_ad_placeholders
        : typeof raw.showAdPlaceholders === 'boolean'
          ? raw.showAdPlaceholders
          : true,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

function mergeNonEmptySettings(base: SiteSettings, overlay: SiteSettings): SiteSettings {
  const result: SiteSettings = { ...base };
  const stringKeys: (keyof SiteSettings)[] = [
    'adDirectLink',
    'telegramLink',
    'discordLink',
    'facebookLink',
    'adBannerHeader',
    'adBannerHeaderMobile',
    'adBannerWatchTop',
    'adBannerWatchTopMobile',
    'adBannerWatchBottom',
    'adBannerWatchBottomMobile',
    'adBannerInFeed',
    'adBannerInFeedMobile',
    'adBannerFooter',
    'adBannerFooterMobile',
  ];
  for (const key of stringKeys) {
    if (overlay[key]) {
      result[key] = overlay[key];
    } else if (typeof result[key] !== 'string') {
      result[key] = '';
    }
  }
  if (typeof overlay.showAdPlaceholders === 'boolean') {
    result.showAdPlaceholders = overlay.showAdPlaceholders;
  } else if (typeof result.showAdPlaceholders !== 'boolean') {
    result.showAdPlaceholders = true;
  }
  return result;
}

export function hydrateSiteSettingsCache(initialSettings?: SiteSettings | null) {
  if (!initialSettings || typeof initialSettings !== 'object') return;
  if (!cachedSiteSettings) {
    cachedSiteSettings = normalizeSiteSettingsRecord(initialSettings);
  }
}

async function loadSiteSettingsOnce(force = false): Promise<SiteSettings> {
  if (!force && cachedSiteSettings) return cachedSiteSettings;
  if (!force && siteSettingsFetchPromise) return siteSettingsFetchPromise;

  siteSettingsFetchPromise = (async () => {
    const [apiResult, sbResult, fsResult] = await Promise.allSettled([
      typeof window !== 'undefined'
        ? fetch('/api/settings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
      isUsingCustomSupabaseEnv
        ? supabase.from('settings').select('*').in('id', ['global', 'global_extended_v1'])
        : Promise.resolve(null),
      (async () => {
        const [dbInstance, { doc, getDoc }] = await Promise.all([
          getFirestoreDbLazy(),
          import('firebase/firestore'),
        ]);
        const snap = await getDoc(doc(dbInstance, 'settings', 'global'));
        return snap.exists() ? snap.data() : null;
      })(),
    ]);

    const fsSettings: SiteSettings =
      fsResult.status === 'fulfilled' && fsResult.value
        ? normalizeSiteSettingsRecord(fsResult.value)
        : {};

    let sbGlobalSettings: SiteSettings = {};
    let sbExtendedSettings: SiteSettings = {};
    if (sbResult.status === 'fulfilled' && sbResult.value && !sbResult.value.error && Array.isArray(sbResult.value.data)) {
      const globalRow = sbResult.value.data.find((r: any) => r.id === 'global');
      const extendedRow = sbResult.value.data.find((r: any) => r.id === 'global_extended_v1');
      if (globalRow) {
        sbGlobalSettings = normalizeSiteSettingsRecord(globalRow);
      }
      if (extendedRow && typeof extendedRow.ad_direct_link === 'string' && extendedRow.ad_direct_link.trim().startsWith('{')) {
        try {
          sbExtendedSettings = normalizeSiteSettingsRecord(JSON.parse(extendedRow.ad_direct_link));
        } catch {
          // ignore invalid JSON fallback
        }
      }
    }

    const apiSettings: SiteSettings =
      apiResult.status === 'fulfilled' && apiResult.value?.settings
        ? normalizeSiteSettingsRecord(apiResult.value.settings)
        : {};

    // Start from Firestore + Supabase column baseline (preserving existing adDirectLink etc.)
    let resolved = mergeNonEmptySettings(fsSettings, sbGlobalSettings);

    // Apply timestamped sources in chronological order so explicit clears & edits always win
    const timestampedSources = [sbExtendedSettings, apiSettings]
      .filter((src) => typeof src.updatedAt === 'number' && src.updatedAt > 0)
      .sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));

    for (const src of timestampedSources) {
      resolved = {
        ...resolved,
        ...src,
        adDirectLink: src.adDirectLink || resolved.adDirectLink || '',
      };
    }

    if (typeof resolved.showAdPlaceholders !== 'boolean') {
      resolved.showAdPlaceholders = true;
    }

    cachedSiteSettings = resolved;
    siteSettingsSubscribers.forEach((cb) => cb(resolved));
    return resolved;
  })().finally(() => {
    siteSettingsFetchPromise = null;
  });

  return siteSettingsFetchPromise;
}

export function useSiteSettings(initialSettings?: SiteSettings | null) {
  if (initialSettings && !cachedSiteSettings) {
    hydrateSiteSettingsCache(initialSettings);
  }
  const [settings, setSettings] = useState<SiteSettings>(() => cachedSiteSettings || initialSettings || {});
  const [loading, setLoading] = useState(!cachedSiteSettings && !initialSettings);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadSiteSettingsOnce(true);
      setSettings(next);
    } catch (err: any) {
      setError(err?.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const listener = (s: SiteSettings) => {
      if (active) setSettings(s);
    };
    siteSettingsSubscribers.add(listener);

    if (!cachedSiteSettings) {
      loadSiteSettingsOnce(false)
        .then((next) => {
          if (active) {
            setSettings(next);
            setLoading(false);
          }
        })
        .catch(() => {
          if (active) setLoading(false);
        });
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
      siteSettingsSubscribers.delete(listener);
    };
  }, []);

  return { settings, loading, error, refresh };
}

export async function saveSiteSettings(settings: Partial<SiteSettings>) {
  if (!cachedSiteSettings) {
    await loadSiteSettingsOnce(false).catch(() => ({}));
  }

  const merged: SiteSettings = {
    ...(cachedSiteSettings || {}),
    ...settings,
  };

  const firestorePayload = {
    adDirectLink: normalizeExternalUrl(merged.adDirectLink),
    telegramLink: normalizeExternalUrl(merged.telegramLink),
    discordLink: normalizeExternalUrl(merged.discordLink),
    facebookLink: normalizeExternalUrl(merged.facebookLink),
    adBannerHeader: sanitizeBannerCode(merged.adBannerHeader),
    adBannerHeaderMobile: sanitizeBannerCode(merged.adBannerHeaderMobile),
    adBannerWatchTop: sanitizeBannerCode(merged.adBannerWatchTop),
    adBannerWatchTopMobile: sanitizeBannerCode(merged.adBannerWatchTopMobile),
    adBannerWatchBottom: sanitizeBannerCode(merged.adBannerWatchBottom),
    adBannerWatchBottomMobile: sanitizeBannerCode(merged.adBannerWatchBottomMobile),
    adBannerInFeed: sanitizeBannerCode(merged.adBannerInFeed),
    adBannerInFeedMobile: sanitizeBannerCode(merged.adBannerInFeedMobile),
    adBannerFooter: sanitizeBannerCode(merged.adBannerFooter),
    adBannerFooterMobile: sanitizeBannerCode(merged.adBannerFooterMobile),
    showAdPlaceholders: merged.showAdPlaceholders !== false,
  };

  const updatedAt = Date.now();
  let savedToServer = false;
  let savedToFirestore = false;
  let savedToSupabase = false;
  let lastError: any = null;

  // 1. Save to Next.js Server API (/api/settings) so banners work immediately across all visitors
  if (typeof window !== 'undefined') {
    try {
      const token = await getActiveAuthBearerToken();
      if (token) {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(firestorePayload),
        });
        if (res.ok) {
          savedToServer = true;
        } else {
          const errData = await res.json().catch(() => ({}));
          lastError = new Error(errData?.error || `Settings API failed (HTTP ${res.status})`);
        }
      }
    } catch (err) {
      lastError = err;
    }
  }

  // 2. Save to custom Supabase project if configured
  if (isUsingCustomSupabaseEnv) {
    try {
      const { error } = await supabase.from('settings').upsert({
        id: 'global',
        ad_direct_link: firestorePayload.adDirectLink,
        telegram_link: firestorePayload.telegramLink,
        discord_link: firestorePayload.discordLink,
        facebook_link: firestorePayload.facebookLink,
        ad_banner_header: firestorePayload.adBannerHeader,
        ad_banner_header_mobile: firestorePayload.adBannerHeaderMobile,
        ad_banner_watch_top: firestorePayload.adBannerWatchTop,
        ad_banner_watch_top_mobile: firestorePayload.adBannerWatchTopMobile,
        ad_banner_watch_bottom: firestorePayload.adBannerWatchBottom,
        ad_banner_watch_bottom_mobile: firestorePayload.adBannerWatchBottomMobile,
        ad_banner_in_feed: firestorePayload.adBannerInFeed,
        ad_banner_in_feed_mobile: firestorePayload.adBannerInFeedMobile,
        ad_banner_footer: firestorePayload.adBannerFooter,
        ad_banner_footer_mobile: firestorePayload.adBannerFooterMobile,
        show_ad_placeholders: firestorePayload.showAdPlaceholders,
      });
      if (error) {
        // Store full extended settings in JSON row so banners still persist even before ALTER TABLE is run
        const [legacyGlobalRes, extendedRes] = await Promise.all([
          supabase.from('settings').upsert({
            id: 'global',
            ad_direct_link: firestorePayload.adDirectLink,
          }),
          supabase.from('settings').upsert({
            id: 'global_extended_v1',
            ad_direct_link: JSON.stringify({ ...firestorePayload, updatedAt }),
          }),
        ]);
        if (!extendedRes.error && !legacyGlobalRes.error) {
          savedToSupabase = true;
        } else {
          lastError = extendedRes.error || legacyGlobalRes.error || error;
        }
      } else {
        await supabase.from('settings').upsert({
          id: 'global_extended_v1',
          ad_direct_link: JSON.stringify({ ...firestorePayload, updatedAt }),
        });
        savedToSupabase = true;
      }
    } catch (err) {
      lastError = err;
    }
  }

  // 3. Mirror to Firestore when permitted by deployed security rules
  try {
    const [dbInstance, { doc, setDoc }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    await setDoc(doc(dbInstance, 'settings', 'global'), firestorePayload, { merge: true });
    savedToFirestore = true;
  } catch (err: any) {
    lastError = err;
    // If legacy live rules only allow adDirectLink, keep adDirectLink synced when updating it
    if (settings.adDirectLink !== undefined) {
      try {
        const [dbInstance, { doc, setDoc }] = await Promise.all([
          getFirestoreDbLazy(),
          import('firebase/firestore'),
        ]);
        await setDoc(
          doc(dbInstance, 'settings', 'global'),
          { adDirectLink: firestorePayload.adDirectLink },
          { merge: true }
        );
      } catch {
        // ignore fallback rejection
      }
    }
    if (!savedToServer && !savedToSupabase && getCurrentFirebaseUser()) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
    }
  }

  if (!savedToServer && !savedToFirestore && !savedToSupabase) {
    throw lastError || new Error('Failed to save settings. Please ensure you are signed in as an admin.');
  }

  cachedSiteSettings = { ...(cachedSiteSettings || {}), ...firestorePayload, updatedAt };
  siteSettingsSubscribers.forEach((cb) => cb(cachedSiteSettings!));
  return true;
}

async function fetchMediaByIdUncached(id: string): Promise<MediaItem | null> {
  if (id.startsWith('wp_')) {
    const rawId = id.replace('wp_', '');
    const cleanUrl = WP_API_URL ? WP_API_URL.replace(/\/+$/, '') : null;
    if (cleanUrl) {
      try {
        const [mRes, tRes] = await Promise.allSettled([
          fetch(`${cleanUrl}/movie/${rawId}`).then((r) => (r.ok ? r.json() : null)),
          fetch(`${cleanUrl}/tv_show/${rawId}`).then((r) => (r.ok ? r.json() : null)),
        ]);
        const post =
          mRes.status === 'fulfilled' && mRes.value
            ? mRes.value
            : tRes.status === 'fulfilled' && tRes.value
              ? tRes.value
              : null;
        if (post) return mapWordPressMedia(post);
      } catch (err) {
        console.warn('WP getMediaById error:', err);
      }
    }
  }

  if (hasReachableSupabaseConfig) {
    try {
      const { data } = await supabase.from('media').select('*').eq('id', id).maybeSingle();
      if (data) return mapSupabaseMedia(data);
    } catch (err) {
      console.warn('Supabase getMediaById fallback:', err);
    }
  }

  try {
    const [dbInstance, { doc, getDoc }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    const snap = await getDoc(doc(dbInstance, 'media', id));
    if (snap.exists()) {
      return mapFirestoreMedia(snap.id, snap.data());
    }
  } catch (err) {
    console.warn('Firestore getMediaById fallback:', err);
  }

  return null;
}

export async function getMediaById(id: string): Promise<MediaItem | null> {
  const cacheKey = `id:${id}`;
  const cached = getCachedMediaLookup(cacheKey);
  if (cached !== undefined) return cached;

  const existing = inFlightMediaDetailLookups.get(cacheKey);
  if (existing) return existing;

  const request = fetchMediaByIdUncached(id)
    .then((result) => {
      setCachedMediaLookup(cacheKey, result);
      return result;
    })
    .finally(() => {
      inFlightMediaDetailLookups.delete(cacheKey);
    });

  inFlightMediaDetailLookups.set(cacheKey, request);
  return request;
}

export async function checkDuplicateMedia(
  type: string,
  title: string,
  year: string,
  tmdbId?: string,
  slug?: string
): Promise<boolean> {
  const existing = await findExistingMediaItem(type, title, year, tmdbId, slug);
  return Boolean(existing);
}

async function fetchMediaBySlugUncached(slug: string): Promise<MediaItem | null> {
  if (hasReachableSupabaseConfig) {
    try {
      const { data } = await supabase.from('media').select('*').eq('custom_slug', slug).maybeSingle();
      if (data) return mapSupabaseMedia(data);
    } catch (err) {
      console.warn('Supabase getMediaBySlug fallback:', err);
    }
  }

  try {
    const [dbInstance, { collection, doc, getDoc, getDocs, query, where, limit }] = await Promise.all([
      getFirestoreDbLazy(),
      import('firebase/firestore'),
    ]);
    const slugSnap = await getDocs(
      query(collection(dbInstance, 'media'), where('slug', '==', slug), limit(1))
    );
    if (!slugSnap.empty) {
      const firstDoc = slugSnap.docs[0];
      return mapFirestoreMedia(firstDoc.id, firstDoc.data());
    }
    const idSnap = await getDoc(doc(dbInstance, 'media', slug));
    if (idSnap.exists()) {
      return mapFirestoreMedia(idSnap.id, idSnap.data());
    }
  } catch (err) {
    console.warn('Firestore getMediaBySlug fallback:', err);
  }

  if (WP_API_URL) {
    try {
      const cleanUrl = WP_API_URL.replace(/\/+$/, '');
      const [mRes, tRes] = await Promise.allSettled([
        fetch(`${cleanUrl}/movie?slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : [])),
        fetch(`${cleanUrl}/tv_show?slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : [])),
      ]);
      const mList = mRes.status === 'fulfilled' && Array.isArray(mRes.value) ? mRes.value : [];
      const tList = tRes.status === 'fulfilled' && Array.isArray(tRes.value) ? tRes.value : [];
      const post = mList[0] || tList[0];
      if (post) return mapWordPressMedia(post);
    } catch (err) {
      console.warn('WP getMediaBySlug error:', err);
    }
  }

  return null;
}

export async function getMediaBySlug(slug: string): Promise<MediaItem | null> {
  const cacheKey = `slug:${slug}`;
  const cached = getCachedMediaLookup(cacheKey);
  if (cached !== undefined) return cached;

  const existing = inFlightMediaDetailLookups.get(cacheKey);
  if (existing) return existing;

  const request = fetchMediaBySlugUncached(slug)
    .then((result) => {
      setCachedMediaLookup(cacheKey, result);
      return result;
    })
    .finally(() => {
      inFlightMediaDetailLookups.delete(cacheKey);
    });

  inFlightMediaDetailLookups.set(cacheKey, request);
  return request;
}

function extractNormalizedGenres(genreInput: string | string[] | undefined): Set<string> {
  const rawList = Array.isArray(genreInput) ? genreInput : [genreInput || ''];
  const out = new Set<string>();
  for (const entry of rawList) {
    if (!entry) continue;
    for (const part of String(entry).split(',')) {
      const clean = part.trim().toLowerCase();
      if (clean) out.add(clean);
    }
  }
  return out;
}

function rankRelatedCandidates(
  candidates: MediaItem[],
  type: string,
  genre: string | string[],
  excludeId: string
): MediaItem[] {
  const targetGenres = extractNormalizedGenres(genre);
  const filtered = candidates.filter((m) => m.id !== excludeId && m.status !== 'Draft');
  if (filtered.length === 0) return [];

  const scoreItem = (candidate: MediaItem): number => {
    let score = candidate.type === type ? 2 : 0;
    const candidateGenres = extractNormalizedGenres(
      candidate.genres && candidate.genres.length > 0 ? candidate.genres : candidate.genre
    );
    let shared = 0;
    targetGenres.forEach((g) => {
      if (candidateGenres.has(g)) shared += 1;
    });
    score += shared * 5;
    const ratingVal = parseFloat(String(candidate.rating || '0')) || 0;
    score += Math.min(ratingVal, 10) * 0.1;
    return score;
  };

  const ranked = [...filtered].sort((a, b) => scoreItem(b) - scoreItem(a));
  const sameType = ranked.filter((m) => m.type === type).slice(0, 8);
  const crossType = ranked.filter((m) => m.type !== type).slice(0, 6);
  const pickedIds = new Set<string>();
  const combined: MediaItem[] = [];

  for (const m of [...sameType, ...crossType, ...ranked]) {
    if (pickedIds.has(m.id)) continue;
    pickedIds.add(m.id);
    combined.push(m);
    if (combined.length >= 14) break;
  }

  return combined;
}

export async function getRelatedMedia(
  type: string,
  genre: string | string[],
  excludeId: string,
  catalogHint?: MediaItem[]
): Promise<MediaItem[]> {
  if (Array.isArray(catalogHint) && catalogHint.length >= 12) {
    const instant = rankRelatedCandidates(catalogHint, type, genre, excludeId);
    if (instant.length >= 6) {
      return instant;
    }
  }

  const genreKey = Array.from(extractNormalizedGenres(genre)).sort().join(',');
  const cacheKey = `${type}:${genreKey}:${excludeId}`;
  const cached = relatedMediaCache.get(cacheKey);
  if (cached && Date.now() <= cached.expiresAt) {
    return cached.value;
  }

  const existing = inFlightRelatedLookups.get(cacheKey);
  if (existing) return existing;

  const request = (async () => {
    let pool: MediaItem[] = [];

    if (hasReachableSupabaseConfig) {
      try {
        const { data } = await supabase
          .from('media')
          .select(LIGHTWEIGHT_MEDIA_COLUMNS)
          .order('created_at', { ascending: false })
          .limit(60);
        pool = (data || []).map(mapSupabaseMedia);
      } catch (err) {
        console.warn('Supabase getRelatedMedia fallback:', err);
      }
    }

    if (pool.length === 0) {
      try {
        const [dbInstance, { collection, getDocs, query, orderBy, limit }] = await Promise.all([
          getFirestoreDbLazy(),
          import('firebase/firestore'),
        ]);
        let snap = null as Awaited<ReturnType<typeof getDocs>> | null;
        try {
          const ordered = await getDocs(
            query(collection(dbInstance, 'media'), orderBy('createdAt', 'desc'), limit(60))
          );
          if (!ordered.empty) snap = ordered;
        } catch {}
        if (!snap) {
          snap = await getDocs(query(collection(dbInstance, 'media'), limit(60)));
        }
        pool = snap.docs.map((d) => mapFirestoreMedia(d.id, d.data()));
      } catch (err) {
        console.warn('Firestore getRelatedMedia fallback:', err);
      }
    }

    const combinedPool = Array.isArray(catalogHint) && catalogHint.length > 0
      ? [...catalogHint, ...pool]
      : pool;
    const dedupMap = new Map<string, MediaItem>();
    for (const item of combinedPool) {
      if (item?.id && !dedupMap.has(item.id) && !isMediaRecentlyDeleted(item.id)) {
        dedupMap.set(item.id, item);
      }
    }

    const ranked = rankRelatedCandidates(Array.from(dedupMap.values()), type, genre, excludeId);
    relatedMediaCache.set(cacheKey, {
      value: ranked,
      expiresAt: Date.now() + CLIENT_MEDIA_CACHE_TTL_MS,
    });
    return ranked;
  })().finally(() => {
    inFlightRelatedLookups.delete(cacheKey);
  });

  inFlightRelatedLookups.set(cacheKey, request);
  return request;
}

export function normalizeActorName(name: string): string {
  return decodeURIComponent(name || '')
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findMatchingActorName(cast: string[] | undefined, queryName: string): string | null {
  if (!Array.isArray(cast) || cast.length === 0) return null;
  const target = normalizeActorName(queryName);
  if (!target) return null;
  for (const member of cast) {
    if (typeof member === 'string' && normalizeActorName(member) === target) {
      return member.trim();
    }
  }
  return null;
}

export function getCreatedTimestamp(createdAt: any): number {
  if (!createdAt) return 0;
  if (typeof createdAt.toMillis === 'function') return createdAt.toMillis();
  if (typeof createdAt.seconds === 'number') return createdAt.seconds * 1000;
  const parsed = Date.parse(String(createdAt));
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getReleaseTimestamp(item: Pick<MediaItem, 'releaseDate' | 'year'>): number {
  const rd = String(item.releaseDate || '').trim();
  if (rd) {
    const parsed = Date.parse(rd);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const yearMatch = /\b(19|20)\d{2}\b/.exec(String(item.year || ''));
  if (yearMatch) {
    const parsedYear = Date.parse(`${yearMatch[0]}-01-01`);
    if (!Number.isNaN(parsedYear)) return parsedYear;
  }
  return 0;
}

export function compareMediaByReleaseDateDesc(a: MediaItem, b: MediaItem): number {
  const diff = getReleaseTimestamp(b) - getReleaseTimestamp(a);
  if (diff !== 0) return diff;
  return getCreatedTimestamp(b.createdAt) - getCreatedTimestamp(a.createdAt);
}

export async function getMediaByActor(actorName: string): Promise<MediaItem[]> {
  const target = normalizeActorName(actorName);
  if (!target) return [];

  let sbItems: MediaItem[] = [];
  if (hasReachableSupabaseConfig) {
    try {
      const sbResult = await supabase
        .from('media')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120);
      sbItems = (sbResult.data || []).map(mapSupabaseMedia);
    } catch {}
  }

  if (sbItems.length === 0) {
    try {
      const [dbInstance, { collection, getDocs, query, orderBy, limit }] = await Promise.all([
        getFirestoreDbLazy(),
        import('firebase/firestore'),
      ]);
      let snap = null;
      try {
        const ordered = await getDocs(
          query(collection(dbInstance, 'media'), orderBy('createdAt', 'desc'), limit(120))
        );
        if (!ordered.empty) snap = ordered;
      } catch {}
      if (!snap) {
        snap = await getDocs(query(collection(dbInstance, 'media'), limit(120)));
      }
      sbItems = snap.docs.map((d) => mapFirestoreMedia(d.id, d.data()));
    } catch {}
  }

  const wpItems = WP_API_URL ? await fetchFromWordPress() : [];
  const allItems = [...sbItems, ...wpItems];

  const seen = new Set<string>();
  const matched: MediaItem[] = [];
  for (const item of allItems) {
    if (seen.has(item.id)) continue;
    if (item.status === 'Draft') continue;
    if (findMatchingActorName(item.cast, target)) {
      seen.add(item.id);
      matched.push(item);
    }
  }

  return matched.sort(compareMediaByReleaseDateDesc);
}

function parseBooleanFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1';
  }
  return value === 1;
}

export const mapFirestoreMedia = (id: string, raw: any): MediaItem => {
  const extra = raw?.subtitles && typeof raw.subtitles === 'object' ? raw.subtitles : {};
  const normalizedType: 'MOVIE' | 'TV' =
    raw?.type === 'TV' || raw?.type === 'TV_SHOW' ? 'TV' : 'MOVIE';
  const rawGenres = raw?.genres ?? extra.genres;
  const genres =
    Array.isArray(rawGenres) && rawGenres.length > 0
      ? rawGenres
      : raw?.genre
        ? String(raw.genre)
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
        : [];
  const releaseDate = raw?.releaseDate || raw?.release_date || extra.releaseDate || '';
  return {
    id,
    title: raw?.title || 'Untitled',
    type: normalizedType,
    imageUrl: raw?.imageUrl || raw?.image_url || '',
    bannerUrl: raw?.bannerUrl || raw?.banner_url || extra.bannerUrl || '',
    rating: raw?.rating ? String(raw.rating) : '',
    year: raw?.year ? String(raw.year) : releaseDate ? String(releaseDate).slice(0, 4) : '',
    releaseDate,
    quality: raw?.quality || 'HD',
    genre: raw?.genre || genres[0] || '',
    genres,
    country: raw?.country || '',
    network: raw?.network || '',
    description: raw?.description || '',
    duration: raw?.duration || extra.duration || '',
    cast: raw?.cast || raw?.cast_list || [],
    seasons: raw?.seasons || [],
    featured: parseBooleanFlag(raw?.featured),
    trending: parseBooleanFlag(raw?.trending),
    isUpcoming: parseBooleanFlag(raw?.isUpcoming ?? raw?.is_upcoming ?? extra.isUpcoming),
    status: (raw?.status || extra.status || 'Published') as 'Published' | 'Draft',
    slug: raw?.slug || raw?.custom_slug || '',
    tmdbId: raw?.tmdbId || raw?.tmdb_id || extra.tmdbId || '',
    videoUrl: raw?.videoUrl || raw?.stream_url || '',
    trailerUrl: raw?.trailerUrl || raw?.trailer_url || extra.trailerUrl || '',
    subtitleUrl: raw?.subtitleUrl || extra.subtitleUrl || '',
    subtitle_vtt: raw?.subtitle_vtt || extra.subtitle_vtt || '',
    language: raw?.language || extra.language || '',
    seoTitle: raw?.seoTitle || raw?.seo_title || extra.seoTitle || '',
    metaDescription: raw?.metaDescription || raw?.meta_description || extra.metaDescription || '',
    keywords: Array.isArray(raw?.keywords)
      ? raw.keywords
      : Array.isArray(extra.keywords)
        ? extra.keywords
        : undefined,
    articleBody: raw?.articleBody || raw?.article_body || extra.articleBody || '',
    schemaMarkup: raw?.schemaMarkup || raw?.schema_markup || extra.schemaMarkup || '',
    players: raw?.players || extra.players || undefined,
    downloads: raw?.downloads || extra.downloads || undefined,
    createdAt: raw?.createdAt || raw?.created_at || undefined,
    _isSummary: false,
  };
};

export const mapSupabaseMedia = (d: any): MediaItem => {
  const extra = d.subtitles && typeof d.subtitles === 'object' ? d.subtitles : {};
  const normalizedType: 'MOVIE' | 'TV' =
    d.type === 'TV' || d.type === 'TV_SHOW' ? 'TV' : 'MOVIE';
  const rawGenres = d.genres ?? d.itemGenres ?? extra.genres;
  const genres =
    Array.isArray(rawGenres) && rawGenres.length > 0
      ? rawGenres
      : d.genre
        ? String(d.genre)
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
        : [];
  const releaseDate = d.release_date || d.releaseDate || extra.releaseDate || '';
  const isSummary = d.seasons === undefined && d.players === undefined && d.downloads === undefined;

  return {
    id: d.id,
    title: d.title || 'Untitled',
    type: normalizedType,
    imageUrl: d.image_url || '',
    rating: d.rating || '',
    year: d.year || (releaseDate ? String(releaseDate).slice(0, 4) : ''),
    releaseDate,
    quality: d.quality || 'HD',
    genre: d.genre || genres[0] || '',
    genres,
    country: d.country || '',
    network: d.network || '',
    description: d.description || '',
    duration: d.duration || extra.duration || '',
    cast: d.cast_list || [],
    seasons: d.seasons || [],
    featured: parseBooleanFlag(d.featured),
    trending: parseBooleanFlag(d.trending),
    isUpcoming: parseBooleanFlag(d.is_upcoming ?? d.isUpcoming ?? extra.isUpcoming),
    status: (d.status || d.itemStatus || extra.status || 'Published') as 'Published' | 'Draft',
    slug: d.custom_slug || '',
    tmdbId: d.tmdbId || d.tmdb_id || extra.tmdbId || '',
    videoUrl: d.stream_url || '',
    bannerUrl: d.banner_url || extra.bannerUrl || '',
    downloads: d.downloads || extra.downloads || undefined,
    players: d.players || extra.players || undefined,
    subtitleUrl: extra.subtitleUrl || '',
    subtitle_vtt: extra.subtitle_vtt || '',
    trailerUrl: d.trailerUrl || d.trailer_url || extra.trailerUrl || '',
    language: d.language || extra.language || '',
    seoTitle: d.seo_title || extra.seoTitle || '',
    metaDescription: d.meta_description || extra.metaDescription || '',
    keywords: Array.isArray(d.keywords)
      ? d.keywords
      : Array.isArray(extra.keywords)
        ? extra.keywords
        : undefined,
    articleBody: d.article_body || extra.articleBody || '',
    schemaMarkup: d.schema_markup || extra.schemaMarkup || '',
    createdAt: d.created_at || undefined,
    _isSummary: isSummary,
  };
};

export const mapWordPressMedia = (post: any): MediaItem => {
  const meta = post.cinemax_data || {};
  const seo = meta.seo || {};
  const isMovie = post.type === 'movie' || !post.type || post.type === 'post';
  const rawDesc = post.content?.rendered || post.excerpt?.rendered || '';
  const cleanDesc = rawDesc.replace(/<[^>]+>/g, '').trim();

  let keywords: string[] | undefined = undefined;
  if (seo.focus_keyword) {
    if (typeof seo.focus_keyword === 'string') {
      keywords = seo.focus_keyword
        .split(',')
        .map((k: string) => k.trim())
        .filter(Boolean);
    } else if (Array.isArray(seo.focus_keyword)) {
      keywords = seo.focus_keyword;
    }
  }

  return {
    id: `wp_${post.id}`,
    title: post.title?.rendered
      ? post.title.rendered
          .replace(/<[^>]+>/g, '')
          .replace(/&#(\d+);/g, (_: any, n: string) => String.fromCharCode(Number(n)))
      : post.title || 'Untitled',
    type: isMovie ? 'MOVIE' : 'TV',
    imageUrl: meta.poster_url || meta.banner_url || '',
    rating: meta.rating || '7.8',
    year: String(meta.year || (meta.release_date ? String(meta.release_date).slice(0, 4) : '')),
    releaseDate: meta.release_date || '',
    quality: meta.quality || 'HD',
    genre: Array.isArray(meta.genres) ? meta.genres.join(', ') : meta.genres || '',
    country: meta.country || '',
    network: meta.network || '',
    description: cleanDesc,
    cast:
      typeof meta.cast === 'string'
        ? meta.cast.split(',').map((s: string) => s.trim())
        : meta.cast || [],
    seasons: meta.seasons || [],
    featured: !!meta.featured,
    trending: !!meta.trending,
    slug: post.slug || `wp-${post.id}`,
    videoUrl: meta.servers?.player1 || '',
    bannerUrl: meta.banner_url || meta.poster_url || '',
    downloads: meta.downloads || undefined,
    players: meta.servers
      ? {
          player1: meta.servers.player1,
          player2: meta.servers.player2,
          player3: meta.servers.player3,
          player4: meta.servers.player4,
        }
      : undefined,
    trailerUrl: meta.trailer_url || '',
    language: meta.language || '',
    seoTitle: seo.title || undefined,
    metaDescription: seo.description || undefined,
    keywords: keywords && keywords.length > 0 ? keywords : undefined,
    canonicalUrl: seo.canonical_url || undefined,
    robots: seo.robots || undefined,
    schemaMarkup: seo.schema || undefined,
  };
};

const WP_API_URL = process.env.NEXT_PUBLIC_WP_API_URL;

async function fetchFromWordPress(): Promise<MediaItem[]> {
  if (!WP_API_URL) return [];
  try {
    const cleanUrl = WP_API_URL.replace(/\/+$/, '');
    const [moviesRes, tvRes] = await Promise.allSettled([
      fetch(`${cleanUrl}/movie?per_page=100&_embed`).then((r) => (r.ok ? r.json() : [])),
      fetch(`${cleanUrl}/tv_show?per_page=100&_embed`).then((r) => (r.ok ? r.json() : [])),
    ]);

    const items: MediaItem[] = [];
    if (moviesRes.status === 'fulfilled' && Array.isArray(moviesRes.value)) {
      items.push(...moviesRes.value.map(mapWordPressMedia));
    }
    if (tvRes.status === 'fulfilled' && Array.isArray(tvRes.value)) {
      items.push(...tvRes.value.map(mapWordPressMedia));
    }
    return items;
  } catch (err) {
    console.warn('WordPress REST API fetch failed:', err);
    return [];
  }
}

const LIGHTWEIGHT_MEDIA_COLUMNS =
  'id, title, type, image_url, rating, year, quality, genre, country, network, description, cast_list, featured, trending, custom_slug, banner_url, created_at, releaseDate:subtitles->>releaseDate, duration:subtitles->>duration, isUpcoming:subtitles->isUpcoming, itemStatus:subtitles->>status, language:subtitles->>language, itemGenres:subtitles->genres, tmdbId:subtitles->>tmdbId, trailerUrl:subtitles->>trailerUrl';

export function useMediaData(pageSize = 48, options?: { defer?: boolean; onDemand?: boolean }) {
  const defer = Boolean(options?.defer);
  const onDemand = Boolean(options?.onDemand);
  const [data, setData] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(!defer && !onDemand);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pageRef = useRef(0);
  const lastFirestoreDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const firestoreModeRef = useRef<'createdAt' | 'docId'>('createdAt');

  const fetchMedia = useCallback(
    async (isLoadMore = false) => {
      try {
        if (isLoadMore) setLoadingMore(true);
        else {
          setLoading(true);
          lastFirestoreDocRef.current = null;
          firestoreModeRef.current = 'createdAt';
        }
        setError(null);

        const currentPage = isLoadMore ? pageRef.current + 1 : 0;

        const [sbResults, wpItems] = await Promise.all([
          hasReachableSupabaseConfig
            ? supabase
                .from('media')
                .select(LIGHTWEIGHT_MEDIA_COLUMNS)
                .order('created_at', { ascending: false })
                .range(currentPage * pageSize, (currentPage + 1) * pageSize - 1)
            : Promise.resolve({ data: null, error: { message: 'Using Firestore' } as any }),
          !isLoadMore && WP_API_URL ? fetchFromWordPress() : Promise.resolve([]),
        ]);

        let sbItems: MediaItem[] = [];
        const shouldAlsoReadFirestore =
          Boolean(sbResults.error) || isFirestoreFallbackActive();

        if (!sbResults.error && Array.isArray(sbResults.data)) {
          sbItems = sbResults.data.map(mapSupabaseMedia);
        }

        if (shouldAlsoReadFirestore) {
          if (!isLoadMore || lastFirestoreDocRef.current) {
            try {
              const [
                dbInstance,
                {
                  collection,
                  getDocs,
                  query: firestoreQuery,
                  limit: firestoreLimit,
                  orderBy: firestoreOrderBy,
                  documentId,
                  startAfter,
                },
              ] = await Promise.all([getFirestoreDbLazy(), import('firebase/firestore')]);

              let snap = null as Awaited<ReturnType<typeof getDocs>> | null;
              if (firestoreModeRef.current === 'createdAt') {
                try {
                  const orderedConstraints = [
                    firestoreOrderBy('createdAt', 'desc'),
                    ...(isLoadMore && lastFirestoreDocRef.current
                      ? [startAfter(lastFirestoreDocRef.current)]
                      : []),
                    firestoreLimit(pageSize),
                  ];
                  const orderedSnap = await getDocs(
                    firestoreQuery(collection(dbInstance, 'media'), ...orderedConstraints)
                  );
                  if (!orderedSnap.empty || isLoadMore) {
                    snap = orderedSnap;
                  } else {
                    firestoreModeRef.current = 'docId';
                  }
                } catch {
                  if (!isLoadMore) {
                    firestoreModeRef.current = 'docId';
                  }
                }
              }

              if (!snap && firestoreModeRef.current === 'docId') {
                const docIdConstraints = [
                  firestoreOrderBy(documentId()),
                  ...(isLoadMore && lastFirestoreDocRef.current
                    ? [startAfter(lastFirestoreDocRef.current)]
                    : []),
                  firestoreLimit(pageSize),
                ];
                snap = await getDocs(
                  firestoreQuery(collection(dbInstance, 'media'), ...docIdConstraints)
                );
              }

              if (snap) {
                lastFirestoreDocRef.current =
                  snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
                const fsItems = snap.docs.map((docSnap) =>
                  mapFirestoreMedia(docSnap.id, docSnap.data())
                );
                if (sbItems.length === 0) {
                  sbItems = fsItems;
                } else {
                  const seenIds = new Set(sbItems.map((m) => m.id));
                  for (const fsItem of fsItems) {
                    if (!seenIds.has(fsItem.id)) {
                      sbItems.push(fsItem);
                      seenIds.add(fsItem.id);
                    }
                  }
                }
              }

              if (!isLoadMore && hasReachableSupabaseConfig && sbResults.error && sbItems.length === 0) {
                setError(sbResults.error.message);
              }
            } catch (fsErr: any) {
              if (sbResults.error) {
                setError(
                  hasReachableSupabaseConfig
                    ? sbResults.error.message
                    : fsErr?.message || 'Failed to load media from Firestore'
                );
              }
            }
          }
        }

        const combined = [...wpItems, ...sbItems]
          .filter((item) => !isMediaRecentlyDeleted(item.id))
          .sort(compareMediaByReleaseDateDesc);

        recordSessionMediaItems(combined);

        if (sbItems.length < pageSize) setHasMore(false);
        else setHasMore(true);

        if (isLoadMore) {
          setData((prev) => {
            const newItems = combined.filter(
              (item) => !prev.some((p) => p.id === item.id || (p.slug && p.slug === item.slug))
            );
            return [...prev, ...newItems].sort(compareMediaByReleaseDateDesc);
          });
          pageRef.current = currentPage;
          setPage(currentPage);
        } else {
          setData(combined);
          pageRef.current = 0;
          setPage(0);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to fetch media from database');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [pageSize]
  );

  useEffect(() => {
    const onMutation = (event: MediaMutationEvent) => {
      setData((prev) => {
        if (event.type === 'delete') {
          return prev.filter((item) => item.id !== event.id);
        }
        const incoming = event.item;
        const idx = prev.findIndex((item) => item.id === incoming.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            ...incoming,
            createdAt: incoming.createdAt || next[idx].createdAt,
          };
          return next.sort(compareMediaByReleaseDateDesc);
        }
        return [incoming, ...prev].sort(compareMediaByReleaseDateDesc);
      });
    };
    mediaMutationSubscribers.add(onMutation);
    return () => {
      mediaMutationSubscribers.delete(onMutation);
    };
  }, []);

  useEffect(() => {
    if (onDemand) return;
    if (data.length > 0 && !defer) return;
    if (!defer) {
      fetchMedia(false);
      return;
    }

    let cancelled = false;
    const runDeferred = () => {
      if (!cancelled) fetchMedia(false);
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(runDeferred, { timeout: 2000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timer = setTimeout(runDeferred, 1200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, defer, onDemand]);

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      fetchMedia(true);
    }
  }, [loadingMore, hasMore, fetchMedia]);

  const ensureLoaded = useCallback(() => {
    if (data.length === 0 && !loading) {
      fetchMedia(false);
    }
  }, [data.length, loading, fetchMedia]);

  const refresh = useCallback(() => fetchMedia(false), [fetchMedia]);

  return { data, loading, loadingMore, hasMore, error, loadMore, refresh, ensureLoaded };
}

export function useCollectionsData() {
  const [data, setData] = useState<MovieCollection[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCollections = useCallback(async () => {
    setLoading(true);
    if (hasReachableSupabaseConfig) {
      try {
        const { data: rows, error } = await supabase
          .from('collections')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && rows && rows.length > 0) {
          const mapped: MovieCollection[] = rows.map((d: any) => ({
            id: d.id,
            title: d.title,
            slug: d.slug,
            description: d.description || '',
            backdropUrl: d.backdrop_url || '',
            posterUrl: d.poster_url || '',
            category: d.category || 'Curated',
            featured: Boolean(d.featured),
            itemIds: Array.isArray(d.item_ids) ? d.item_ids : [],
            createdAt: d.created_at,
            updatedAt: d.updated_at,
          }));
          setData(mapped);
          if (typeof window !== 'undefined') {
            localStorage.setItem('moviezen_collections', JSON.stringify(mapped));
          }
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn('Supabase fetchCollections notice:', err);
      }
    }

    const { defaultCollections } = await import('./data/defaultCollections');
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('moviezen_collections');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setData(parsed);
            setLoading(false);
            return;
          }
        } catch (_) {}
      }
      localStorage.setItem('moviezen_collections', JSON.stringify(defaultCollections));
    }

    setData(defaultCollections);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  const saveCollection = async (item: MovieCollection) => {
    const { error } = await supabase.from('collections').upsert({
      id: item.id,
      title: item.title,
      slug: item.slug,
      description: item.description || '',
      backdrop_url: item.backdropUrl || '',
      poster_url: item.posterUrl || '',
      category: item.category || 'Curated',
      featured: Boolean(item.featured),
      item_ids: Array.isArray(item.itemIds) ? item.itemIds : [],
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    setData((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [item, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('moviezen_collections', JSON.stringify(next));
      }
      return next;
    });
  };

  const deleteCollection = async (id: string) => {
    const { error } = await supabase.from('collections').delete().eq('id', id);
    if (error) throw error;

    setData((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (typeof window !== 'undefined') {
        localStorage.setItem('moviezen_collections', JSON.stringify(next));
      }
      return next;
    });
  };

  return { data, loading, refresh: fetchCollections, saveCollection, deleteCollection };
}

export function useBlogData() {
  const [data, setData] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    if (hasReachableSupabaseConfig) {
      try {
        const { data: rows } = await supabase
          .from('blog_posts')
          .select('*')
          .order('created_at', { ascending: false });
        if (rows) {
          setData(
            rows.map((d: any) => ({
              id: d.id,
              title: d.title || '',
              slug: d.slug || d.id,
              content: d.content || '',
              excerpt: d.excerpt || '',
              coverImage: d.image_url || '',
              createdAt: d.created_at,
            }))
          );
        }
      } catch (_) {}
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  return { data, loading, refresh: fetchPosts };
}

interface AuthSnapshot {
  user: any | null;
  isAdmin: boolean;
  loading: boolean;
}

function computeIsAdmin(email: string | null | undefined, userObj?: any): boolean {
  if (
    userObj?.app_metadata?.role === 'admin' ||
    userObj?.app_metadata?.is_admin === true ||
    userObj?.user_metadata?.role === 'admin'
  ) {
    return true;
  }

  const adminEmails = [
    'moviesclip808@gmail.com',
    'admin@admin.com',
    'sampat0529@gmail.com',
    'sampathwork888@gmail.com',
  ];
  const adminEmailsConfig = process.env.NEXT_PUBLIC_ADMIN_EMAILS;
  if (adminEmailsConfig) {
    adminEmails.push(...adminEmailsConfig.split(',').map((e: string) => e.trim()));
  }
  const normalizedEmail = email?.trim().toLowerCase();
  return Boolean(
    normalizedEmail && adminEmails.some((allowed) => allowed.toLowerCase() === normalizedEmail)
  );
}

let sharedAuthSnapshot: AuthSnapshot = { user: null, isAdmin: false, loading: false };
let authInitStarted = false;
let authIdleScheduled = false;
const authSubscribers = new Set<(snap: AuthSnapshot) => void>();

function publishAuthSnapshot(next: AuthSnapshot) {
  sharedAuthSnapshot = next;
  authSubscribers.forEach((cb) => cb(next));
}

export async function ensureAuthInitialized() {
  if (authInitStarted || typeof window === 'undefined') return;
  authInitStarted = true;

  if (!sharedAuthSnapshot.user) {
    publishAuthSnapshot({ ...sharedAuthSnapshot, loading: true });
  }

  try {
    const [fbAuth, { onAuthStateChanged }] = await Promise.all([
      getFirebaseAuthLazy(),
      import('firebase/auth'),
    ]);

    onAuthStateChanged(fbAuth, (fbUser) => {
      cachedFirebaseUser = fbUser;
      if (fbUser) {
        markAuthSessionHint(true);
        const unifiedUser = {
          id: fbUser.uid,
          uid: fbUser.uid,
          email: fbUser.email,
          email_verified: fbUser.emailVerified,
          user_metadata: {
            avatar_url: fbUser.photoURL || undefined,
            full_name: fbUser.displayName || undefined,
            display_name: fbUser.displayName || undefined,
          },
        };
        publishAuthSnapshot({
          user: unifiedUser,
          isAdmin: computeIsAdmin(fbUser.email, unifiedUser),
          loading: false,
        });
      } else {
        supabase.auth
          .getSession()
          .then(({ data: { session } }) => {
            if (session?.user) {
              markAuthSessionHint(true);
              publishAuthSnapshot({
                user: session.user,
                isAdmin: computeIsAdmin(session.user.email, session.user),
                loading: false,
              });
            } else {
              publishAuthSnapshot({ user: null, isAdmin: false, loading: false });
            }
          })
          .catch(() => {
            publishAuthSnapshot({ user: null, isAdmin: false, loading: false });
          });
      }
    });
  } catch {
    publishAuthSnapshot({ user: null, isAdmin: false, loading: false });
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      markAuthSessionHint(true);
      publishAuthSnapshot({
        user: session.user,
        isAdmin: computeIsAdmin(session.user.email, session.user),
        loading: false,
      });
    } else if (!getCurrentFirebaseUser()) {
      markAuthSessionHint(false);
      publishAuthSnapshot({ user: null, isAdmin: false, loading: false });
    }
  });
}

function scheduleAuthListeners(eager = false) {
  if (authInitStarted || typeof window === 'undefined') return;
  if (eager || hasLikelyAuthSession()) {
    ensureAuthInitialized();
    return;
  }
  if (authIdleScheduled) return;
  authIdleScheduled = true;

  const trigger = () => {
    ensureAuthInitialized();
  };

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(trigger, { timeout: 4500 });
  } else {
    setTimeout(trigger, 3000);
  }
}

export function useAuth(options?: { eager?: boolean }) {
  const eager = Boolean(options?.eager);
  const [authState, setAuthState] = useState<AuthSnapshot>(() =>
    eager && !authInitStarted ? { user: null, isAdmin: false, loading: true } : sharedAuthSnapshot
  );

  useEffect(() => {
    scheduleAuthListeners(eager);
    setAuthState(sharedAuthSnapshot);
    const listener = (snap: AuthSnapshot) => setAuthState(snap);
    authSubscribers.add(listener);
    return () => {
      authSubscribers.delete(listener);
    };
  }, [eager]);

  return authState;
}

export async function signOutUser() {
  markAuthSessionHint(false);
  cachedFirebaseUser = null;
  try {
    const [fbAuth, { signOut }] = await Promise.all([
      getFirebaseAuthLazy(),
      import('firebase/auth'),
    ]);
    await signOut(fbAuth);
  } catch (_) {}
  try {
    await supabase.auth.signOut();
  } catch (_) {}
  publishAuthSnapshot({ user: null, isAdmin: false, loading: false });
}
