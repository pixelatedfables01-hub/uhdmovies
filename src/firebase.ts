import { createClient, User } from '@supabase/supabase-js';
import { useState, useEffect } from 'react';
import { MediaItem, BlogPost, MovieCollection } from './types';
import { defaultCollections } from './data/defaultCollections';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  getDocFromServer 
} from 'firebase/firestore';
import { 
  getAuth, 
  onAuthStateChanged, 
  signOut as firebaseSignOut 
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase
const firebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const firestoreDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const firebaseAuth = getAuth(firebaseApp);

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
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth.currentUser?.uid,
      email: firebaseAuth.currentUser?.email,
      emailVerified: firebaseAuth.currentUser?.emailVerified,
      isAnonymous: firebaseAuth.currentUser?.isAnonymous,
      tenantId: firebaseAuth.currentUser?.tenantId,
      providerInfo: firebaseAuth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on boot
async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore connection notice: client appears offline.");
    }
  }
}
testFirestoreConnection();

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://haeospomrrhjhkyxyfpq.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const auth = supabase.auth;
export const db = supabase; // Exported for compatibility
export const storage = supabase.storage;

export async function saveFormSubmission(usernameOrEmail: string) {
  const { data: { session } } = await supabase.auth.getSession();
  await supabase.from('submissions').insert({
    id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    username_or_email: usernameOrEmail,
    user_id: session?.user?.id || null
  });
  return true;
}

export async function saveReport(mediaItemId: string, reason: string, details?: string) {
  const { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user?.id || "anonymous";
  
  await supabase.from('reports').insert({
    id: `report_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    user_id: userId,
    media_item_id: mediaItemId,
    reason,
    details: details || "",
    status: "pending"
  });
  return true;
}

export async function saveToWatchlist(mediaItemId: string) {
  const { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user?.id;
  if (!userId) throw new Error("User must be authenticated to add to watchlist");

  await supabase.from('watchlist').insert({
    id: `wl_${userId}_${mediaItemId}`,
    user_id: userId,
    media_item_id: mediaItemId
  });
  return true;
}

export async function toggleFavorite(mediaItemId: string, isFavorited: boolean) {
  const { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user?.id;
  if (!userId) throw new Error("User must be authenticated to favorite an item");

  const favoriteId = `fav_${userId}_${mediaItemId}`;
  
  if (isFavorited) {
    await supabase.from('favorites').delete().eq('id', favoriteId);
    return false;
  } else {
    await supabase.from('favorites').insert({
      id: favoriteId,
      user_id: userId,
      media_item_id: mediaItemId
    });
    return true;
  }
}

export async function checkIsFavorite(mediaItemId: string) {
  const { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user?.id;
  if (!userId) return false;
  
  const favoriteId = `fav_${userId}_${mediaItemId}`;
  const { data } = await supabase.from('favorites').select('id').eq('id', favoriteId).single();
  return !!data;
}

export async function saveMediaItem(mediaData: any) {
  const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const itemToSave = {
    ...mediaData,
    id: mediaId,
  };
  const { error } = await supabase.from('media').insert({
    id: itemToSave.id,
    title: itemToSave.title,
    type: itemToSave.type,
    image_url: itemToSave.imageUrl,
    rating: itemToSave.rating,
    year: itemToSave.year,
    quality: itemToSave.quality,
    genre: itemToSave.genre,
    country: itemToSave.country,
    network: itemToSave.network,
    description: itemToSave.description,
    cast_list: itemToSave.cast,
    seasons: itemToSave.seasons,
    featured: itemToSave.featured,
    trending: itemToSave.trending,
    custom_slug: itemToSave.slug,
    stream_url: itemToSave.videoUrl,
    banner_url: itemToSave.bannerUrl,
    downloads: itemToSave.downloads,
    players: itemToSave.players,
    subtitles: {
      subtitleUrl: itemToSave.subtitleUrl,
      subtitle_vtt: itemToSave.subtitle_vtt,
      trailerUrl: itemToSave.trailerUrl,
      language: itemToSave.language
    }
  });
  if (error) throw error;
  return itemToSave;
}

export async function updateMediaItem(mediaId: string, mediaData: any) {
  const { error } = await supabase.from('media').update({
    title: mediaData.title,
    type: mediaData.type,
    image_url: mediaData.imageUrl,
    rating: mediaData.rating,
    year: mediaData.year,
    quality: mediaData.quality,
    genre: mediaData.genre,
    country: mediaData.country,
    network: mediaData.network,
    description: mediaData.description,
    cast_list: mediaData.cast,
    seasons: mediaData.seasons,
    featured: mediaData.featured,
    trending: mediaData.trending,
    custom_slug: mediaData.slug,
    stream_url: mediaData.videoUrl,
    banner_url: mediaData.bannerUrl,
    downloads: mediaData.downloads,
    players: mediaData.players,
    subtitles: {
      subtitleUrl: mediaData.subtitleUrl,
      subtitle_vtt: mediaData.subtitle_vtt,
      trailerUrl: mediaData.trailerUrl,
      language: mediaData.language
    }
  }).eq('id', mediaId);
  if (error) throw error;
  return true;
}

export async function deleteMediaItem(mediaId: string) {
  const { error } = await supabase.from('media').delete().eq('id', mediaId);
  if (error) throw error;
  return true;
}

export async function uploadSubtitleFile(file: File): Promise<string> {
  const filePath = `subtitles/${Date.now()}_${file.name}`;
  const { data, error } = await supabase.storage.from('files').upload(filePath, file);
  if (error) throw error;
  return supabase.storage.from('files').getPublicUrl(filePath).data.publicUrl;
}

export async function uploadImageFile(file: File): Promise<string> {
  const filePath = `images/${Date.now()}_${file.name.replace(/\\.[^/.]+$/, "")}.webp`;
  const { data, error } = await supabase.storage.from('files').upload(filePath, file);
  if (error) throw error;
  return supabase.storage.from('files').getPublicUrl(filePath).data.publicUrl;
}

export interface Report {
  id: string;
  userId: string;
  mediaItemId: string;
  reason: string;
  details: string;
  status: "pending" | "reviewed" | "resolved";
  createdAt: any;
}

export function useReportsData() {
  const [data, setData] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('reports').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      if (data) {
        setData(data.map(d => ({
          id: d.id,
          userId: d.user_id,
          mediaItemId: d.media_item_id,
          reason: d.reason,
          details: d.details,
          status: d.status,
          createdAt: d.created_at
        } as Report)));
      }
      setLoading(false);
    });
  }, []);

  return { data, loading };
}

export async function updateReportStatus(reportId: string, status: "pending" | "reviewed" | "resolved") {
  await supabase.from('reports').update({ status }).eq('id', reportId);
  return true;
}

export interface SiteSettings {
  adDirectLink?: string;
  [key: string]: any;
}

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('settings').select('*').eq('id', 'global').single().then(({ data }) => {
      if (data) {
        setSettings({ adDirectLink: data.ad_direct_link, ...data });
      }
      setLoading(false);
    });
  }, []);

  return { settings, loading };
}

export async function saveSiteSettings(settings: Partial<SiteSettings>) {
  await supabase.from('settings').upsert({ id: 'global', ad_direct_link: settings.adDirectLink });
}

export async function getMediaById(id: string) {
  if (id.startsWith('wp_')) {
    const rawId = id.replace('wp_', '');
    const cleanUrl = WP_API_URL ? WP_API_URL.replace(/\/+$/, '') : null;
    if (cleanUrl) {
      try {
        const [mRes, tRes] = await Promise.allSettled([
          fetch(`${cleanUrl}/movie/${rawId}`).then(r => r.ok ? r.json() : null),
          fetch(`${cleanUrl}/tv_show/${rawId}`).then(r => r.ok ? r.json() : null),
        ]);
        const post = (mRes.status === 'fulfilled' && mRes.value) ? mRes.value : ((tRes.status === 'fulfilled' && tRes.value) ? tRes.value : null);
        if (post) return mapWordPressMedia(post);
      } catch (err) {
        console.warn("WP getMediaById error:", err);
      }
    }
  }

  const { data } = await supabase.from('media').select('*').eq('id', id).single();
  return data ? mapSupabaseMedia(data) : null;
}

export async function checkDuplicateMedia(type: string, title: string, year: string): Promise<boolean> {
  const { count } = await supabase.from('media').select('*', { count: 'exact', head: true }).eq('type', type).eq('title', title).eq('year', year);
  return (count || 0) > 0;
}

export async function getMediaBySlug(slug: string) {
  const { data } = await supabase.from('media').select('*').eq('custom_slug', slug).single();
  if (data) return mapSupabaseMedia(data);

  if (WP_API_URL) {
    try {
      const cleanUrl = WP_API_URL.replace(/\/+$/, '');
      const [mRes, tRes] = await Promise.allSettled([
        fetch(`${cleanUrl}/movie?slug=${encodeURIComponent(slug)}`).then(r => r.ok ? r.json() : []),
        fetch(`${cleanUrl}/tv_show?slug=${encodeURIComponent(slug)}`).then(r => r.ok ? r.json() : [])
      ]);
      const mList = mRes.status === 'fulfilled' && Array.isArray(mRes.value) ? mRes.value : [];
      const tList = tRes.status === 'fulfilled' && Array.isArray(tRes.value) ? tRes.value : [];
      const post = mList[0] || tList[0];
      if (post) return mapWordPressMedia(post);
    } catch (err) {
      console.warn("WP getMediaBySlug error:", err);
    }
  }

  return null;
}

export async function getRelatedMedia(type: string, genre: string, excludeId: string) {
  const { data: q1 } = await supabase.from('media').select('*').eq('type', type).eq('genre', genre).neq('id', excludeId).limit(15);
  let related = (q1 || []).map(mapSupabaseMedia);

  if (related.length < 5) {
    const { data: q2 } = await supabase.from('media').select('*').eq('type', type).neq('id', excludeId).limit(15);
    const more = (q2 || []).map(mapSupabaseMedia);
    const existingIds = new Set(related.map(r => r.id));
    for (const m of more) {
      if (!existingIds.has(m.id)) {
        related.push(m);
        existingIds.add(m.id);
      }
    }
  }

  return related.slice(0, 10);
}

export const mapSupabaseMedia = (d: any): MediaItem => ({
  id: d.id,
  title: d.title || "Untitled",
  type: d.type || "MOVIE",
  imageUrl: d.image_url || "",
  rating: d.rating || "",
  year: d.year || "",
  quality: d.quality || "HD",
  genre: d.genre || "",
  country: d.country || "",
  network: d.network || "",
  description: d.description || "",
  cast: d.cast_list || [],
  seasons: d.seasons || [],
  featured: d.featured || false,
  trending: d.trending || false,
  slug: d.custom_slug || "",
  videoUrl: d.stream_url || "",
  bannerUrl: d.banner_url || "",
  downloads: d.downloads || undefined,
  players: d.players || undefined,
  subtitleUrl: d.subtitles?.subtitleUrl || "",
  subtitle_vtt: d.subtitles?.subtitle_vtt || "",
  trailerUrl: d.subtitles?.trailerUrl || "",
  language: d.subtitles?.language || ""
});

export const mapWordPressMedia = (post: any): MediaItem => {
  const meta = post.cinemax_data || {};
  const seo = meta.seo || {};
  const isMovie = post.type === 'movie' || !post.type || post.type === 'post';
  const rawDesc = post.content?.rendered || post.excerpt?.rendered || "";
  const cleanDesc = rawDesc.replace(/<[^>]+>/g, '').trim();

  // Extract focus keywords from Rank Math or meta
  let keywords: string[] | undefined = undefined;
  if (seo.focus_keyword) {
    if (typeof seo.focus_keyword === 'string') {
      keywords = seo.focus_keyword.split(',').map((k: string) => k.trim()).filter(Boolean);
    } else if (Array.isArray(seo.focus_keyword)) {
      keywords = seo.focus_keyword;
    }
  }

  return {
    id: `wp_${post.id}`,
    title: post.title?.rendered ? post.title.rendered.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_: any, n: string) => String.fromCharCode(Number(n))) : (post.title || "Untitled"),
    type: isMovie ? "MOVIE" : "TV",
    imageUrl: meta.poster_url || meta.banner_url || "",
    rating: meta.rating || "7.8",
    year: String(meta.year || ""),
    quality: meta.quality || "HD",
    genre: Array.isArray(meta.genres) ? meta.genres.join(', ') : (meta.genres || ""),
    country: meta.country || "",
    network: meta.network || "",
    description: cleanDesc,
    cast: typeof meta.cast === 'string' ? meta.cast.split(',').map((s: string) => s.trim()) : (meta.cast || []),
    seasons: meta.seasons || [],
    featured: !!meta.featured,
    trending: !!meta.trending,
    slug: post.slug || `wp-${post.id}`,
    videoUrl: meta.servers?.player1 || "",
    bannerUrl: meta.banner_url || meta.poster_url || "",
    downloads: meta.downloads || undefined,
    players: meta.servers ? {
      player1: meta.servers.player1,
      player2: meta.servers.player2,
      player3: meta.servers.player3,
      player4: meta.servers.player4,
    } : undefined,
    trailerUrl: meta.trailer_url || "",
    language: meta.language || "",
    seoTitle: seo.title || undefined,
    metaDescription: seo.description || undefined,
    keywords: keywords && keywords.length > 0 ? keywords : undefined,
    canonicalUrl: seo.canonical_url || undefined,
    robots: seo.robots || undefined,
    schemaMarkup: seo.schema || undefined
  };
};

const WP_API_URL = import.meta.env.VITE_WP_API_URL;

async function fetchFromWordPress(): Promise<MediaItem[]> {
  if (!WP_API_URL) return [];
  try {
    const cleanUrl = WP_API_URL.replace(/\/+$/, '');
    const [moviesRes, tvRes] = await Promise.allSettled([
      fetch(`${cleanUrl}/movie?per_page=100&_embed`).then(r => r.ok ? r.json() : []),
      fetch(`${cleanUrl}/tv_show?per_page=100&_embed`).then(r => r.ok ? r.json() : [])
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
    console.warn("WordPress REST API fetch failed:", err);
    return [];
  }
}

export function useMediaData(pageSize = 24) {
  const [data, setData] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  const fetchMedia = async (isLoadMore = false) => {
    try {
      if (isLoadMore) setLoadingMore(true);
      else setLoading(true);

      const currentPage = isLoadMore ? page + 1 : 0;
      
      const [sbResults, wpItems] = await Promise.all([
        supabase
          .from('media')
          .select('*')
          .order('created_at', { ascending: false })
          .range(currentPage * pageSize, (currentPage + 1) * pageSize - 1),
        (!isLoadMore && WP_API_URL) ? fetchFromWordPress() : Promise.resolve([])
      ]);
      
      const rawResults = sbResults.data || [];
      const sbItems = rawResults.map(mapSupabaseMedia);

      const combined = [...wpItems, ...sbItems];

      if (sbItems.length < pageSize) setHasMore(false);
      else setHasMore(true);

      if (isLoadMore) {
        setData(prev => {
          const newItems = combined.filter(item => !prev.some(p => p.id === item.id || (p.slug && p.slug === item.slug)));
          return [...prev, ...newItems];
        });
        setPage(currentPage);
      } else {
        setData(combined);
        setPage(0);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchMedia(true);
    }
  };

  const refresh = () => fetchMedia(false);

  return { data, loading, loadingMore, hasMore, loadMore, refresh };
}

export function useCollectionsData() {
  const [data, setData] = useState<MovieCollection[]>(defaultCollections);
  const [loading, setLoading] = useState(true);

  const fetchCollections = async () => {
    setLoading(true);
    try {
      const { collection: fsCollection, getDocs: fsGetDocs, query: fsQuery } = await import('firebase/firestore');
      const snap = await fsGetDocs(fsQuery(fsCollection(firestoreDb, 'collections')));
      if (!snap.empty) {
        const items: MovieCollection[] = [];
        snap.forEach(docSnap => {
          items.push({ id: docSnap.id, ...docSnap.data() } as MovieCollection);
        });
        const merged = [...items];
        for (const def of defaultCollections) {
          if (!merged.some(m => m.id === def.id || m.slug === def.slug)) {
            merged.push(def);
          }
        }
        setData(merged);
        localStorage.setItem('moviezen_collections', JSON.stringify(merged));
        setLoading(false);
        return;
      }
    } catch (err) {
      console.warn("Firestore fetchCollections error, checking local storage:", err);
    }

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

    setData(defaultCollections);
    localStorage.setItem('moviezen_collections', JSON.stringify(defaultCollections));
    setLoading(false);
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const saveCollection = async (item: MovieCollection) => {
    try {
      const { doc: fsDoc, setDoc: fsSetDoc } = await import('firebase/firestore');
      await fsSetDoc(fsDoc(firestoreDb, 'collections', item.id), item, { merge: true });
    } catch (e) {
      console.warn("Could not save collection to firestore:", e);
    }
    setData(prev => {
      const exists = prev.some(c => c.id === item.id);
      const next = exists ? prev.map(c => c.id === item.id ? item : c) : [item, ...prev];
      localStorage.setItem('moviezen_collections', JSON.stringify(next));
      return next;
    });
  };

  const deleteCollection = async (id: string) => {
    try {
      const { doc: fsDoc, deleteDoc: fsDeleteDoc } = await import('firebase/firestore');
      await fsDeleteDoc(fsDoc(firestoreDb, 'collections', id));
    } catch (e) {
      console.warn("Could not delete collection from firestore:", e);
    }
    setData(prev => {
      const next = prev.filter(c => c.id !== id);
      localStorage.setItem('moviezen_collections', JSON.stringify(next));
      return next;
    });
  };

  return { data, loading, refresh: fetchCollections, saveCollection, deleteCollection };
}

export function useBlogData() {
  const [data, setData] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);
  return { data, loading, refresh: () => {} };
}

export function useAuth() {
  const [user, setUser] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkAdmin = (email: string | null | undefined) => {
    const adminEmails = ["moviesclip808@gmail.com", "admin@admin.com"];
    const adminEmailsConfig = import.meta.env.VITE_ADMIN_EMAILS;
    if (adminEmailsConfig) {
      adminEmails.push(...adminEmailsConfig.split(",").map((e: string) => e.trim()));
    }
    setIsAdmin(!!email && adminEmails.includes(email));
  };

  useEffect(() => {
    // 1. Firebase Auth listener
    const unsubscribeFirebase = onAuthStateChanged(firebaseAuth, (fbUser) => {
      if (fbUser) {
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
        setUser(unifiedUser);
        checkAdmin(fbUser.email);
        setLoading(false);
      } else {
        // Check Supabase if Firebase user is null
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session?.user) {
            setUser(session.user);
            checkAdmin(session.user.email);
          } else {
            setUser(null);
            setIsAdmin(false);
          }
          setLoading(false);
        }).catch(() => {
          setLoading(false);
        });
      }
    });

    // 2. Supabase Auth listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        checkAdmin(session.user.email);
      } else if (!firebaseAuth.currentUser) {
        setUser(null);
        setIsAdmin(false);
      }
    });

    return () => {
      unsubscribeFirebase();
      subscription.unsubscribe();
    };
  }, []);

  return { user, isAdmin, loading };
}

export async function signOutUser() {
  try {
    await firebaseSignOut(firebaseAuth);
  } catch (_) {}
  try {
    await supabase.auth.signOut();
  } catch (_) {}
}

