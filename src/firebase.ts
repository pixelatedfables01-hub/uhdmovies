import { createClient, User } from '@supabase/supabase-js';
import { useState, useEffect } from 'react';
import { MediaItem, BlogPost } from './types';
import { discoverMovies, latestMovies, latestTv } from './data';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://haeospomrrhjhkyxyfpq.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const auth = supabase.auth;
export const db = supabase; // Exported for compatibility, but you should update usages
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
    custom_slug: itemToSave.customSlug,
    stream_url: itemToSave.streamUrl,
    subtitles: itemToSave.subtitles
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
    custom_slug: mediaData.customSlug,
    stream_url: mediaData.streamUrl,
    subtitles: mediaData.subtitles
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
  const { data } = await supabase.from('media').select('*').eq('id', id).single();
  if (data) return mapSupabaseMedia(data);
  const mockMedia = [...discoverMovies, ...latestMovies, ...latestTv];
  return mockMedia.find(m => m.id === id) || null;
}

export async function checkDuplicateMedia(type: string, title: string, year: string): Promise<boolean> {
  const { count } = await supabase.from('media').select('*', { count: 'exact', head: true }).eq('type', type).eq('title', title).eq('year', year);
  return (count || 0) > 0;
}

export async function getMediaBySlug(slug: string) {
  const { data } = await supabase.from('media').select('*').eq('custom_slug', slug).single();
  if (data) return mapSupabaseMedia(data);
  const mockMedia = [...discoverMovies, ...latestMovies, ...latestTv];
  return mockMedia.find(m => m.customSlug === slug) || null;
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

  // Fallback to mock data if still lacking
  if (related.length < 10) {
    const mockMedia = [...discoverMovies, ...latestMovies, ...latestTv];
    const moreMock = mockMedia.filter(m => m.type === type && m.id !== excludeId);
    const existingIds = new Set(related.map(r => r.id));
    for (const m of moreMock) {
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
  videoUrl: d.stream_url || ""
});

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
      
      const { data: results } = await supabase
        .from('media')
        .select('*')
        .order('created_at', { ascending: false })
        .range(currentPage * pageSize, (currentPage + 1) * pageSize - 1);
      
      if (results) {
        const items = results.map(mapSupabaseMedia);
        if (items.length < pageSize) setHasMore(false);
        else setHasMore(true);

        if (isLoadMore) {
          setData(prev => {
            const newItems = items.filter(item => !prev.some(p => p.id === item.id));
            return [...prev, ...newItems];
          });
          setPage(currentPage);
        } else {
          const mockMedia = [...discoverMovies, ...latestMovies, ...latestTv];
          const existingIds = new Set(items.map(i => i.id));
          const existingTitles = new Set(items.map(i => i.title));
          const filteredMock = mockMedia.filter(m => !existingTitles.has(m.title) && !existingIds.has(m.id));
          setData([...items, ...filteredMock]);
          setPage(0);
        }
      } else {
         setHasMore(false);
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

  return { data, loading, loadingMore, hasMore, loadMore };
}

export function useBlogData() {
  const [data, setData] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('blogs').select('*').order('created_at', { ascending: false }).then(({ data }) => {
      if (data) {
        setData(data.map(d => ({
          id: d.id,
          title: d.title,
          slug: d.slug,
          excerpt: d.excerpt,
          content: d.content,
          imageUrl: d.image_url,
          author: d.author,
          publishedAt: d.published_at,
          createdAt: d.created_at,
          status: "Published"
        } as BlogPost)));
      }
      setLoading(false);
    });
  }, []);

  return { data, loading };
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
      checkAdmin(session?.user?.email);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      checkAdmin(session?.user?.email);
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkAdmin = (email: string | null | undefined) => {
    const adminEmails = ["moviesclip808@gmail.com", "admin@admin.com"];
    const adminEmailsConfig = import.meta.env.VITE_ADMIN_EMAILS;
    if (adminEmailsConfig) {
      adminEmails.push(...adminEmailsConfig.split(",").map((e: string) => e.trim()));
    }
    setIsAdmin(!!email && adminEmails.includes(email));
  };

  return { user, isAdmin, loading };
}
