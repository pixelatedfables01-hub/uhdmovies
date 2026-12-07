import fs from "fs";
import path from "path";
import dns from "dns";
import { unstable_cache } from "next/cache";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  query,
  where,
  limit,
  Firestore,
} from "firebase/firestore";
import { createClient } from "@supabase/supabase-js";
import type { MediaItem } from "@/types";

let cachedDb: Firestore | null = null;

export function getServerFirestore(): Firestore | null {
  if (cachedDb) return cachedDb;
  const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
  if (!fs.existsSync(configPath)) return null;
  try {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    return cachedDb;
  } catch (err) {
    console.error("Failed to initialize server Firestore:", err);
    return null;
  }
}

let supabaseUnhealthyUntil = 0;

function hasCustomServerSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL
  );
}

function getServerSupabaseHost(): string {
  const rawUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://haeospomrrhjhkyxyfpq.supabase.co";
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "";
  }
}

async function isSupabaseDnsReachable(): Promise<boolean> {
  const host = getServerSupabaseHost();
  if (!host) return false;
  try {
    const ok = await Promise.race([
      dns.promises
        .lookup(host)
        .then(() => true)
        .catch(() => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 250)),
    ]);
    if (!ok) {
      markServerSupabaseUnhealthy(true);
    }
    return ok;
  } catch {
    markServerSupabaseUnhealthy(true);
    return false;
  }
}

export function shouldSkipServerSupabase(): boolean {
  return Date.now() < supabaseUnhealthyUntil;
}

export function markServerSupabaseUnhealthy(isPermanentDnsError = false) {
  const ttlMs = isPermanentDnsError ? 5 * 60_000 : 60_000;
  supabaseUnhealthyUntil = Date.now() + ttlMs;
}

async function runSupabaseWithTimeout<T>(
  fn: (supabase: ReturnType<typeof getServerSupabase>) => PromiseLike<T>,
  timeoutMs = 1000
): Promise<T | null> {
  if (shouldSkipServerSupabase()) return null;
  if (!(await isSupabaseDnsReachable())) return null;
  try {
    const supabase = getServerSupabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        markServerSupabaseUnhealthy(false);
        resolve(null);
      }, timeoutMs);
    });
    const res = await Promise.race([
      Promise.resolve(fn(supabase)).catch((err: any) => {
        const msg = String(err?.message || err?.cause?.code || err || "");
        const isDns = msg.includes("ENOTFOUND") || msg.includes("EAI_AGAIN") || msg.includes("fetch failed");
        markServerSupabaseUnhealthy(isDns);
        return null;
      }),
      timeoutPromise,
    ]);
    if (timer) clearTimeout(timer);
    if (res && typeof res === "object" && "error" in (res as any) && (res as any).error) {
      const errObj = (res as any).error;
      const msg = String(errObj?.message || errObj?.details || "");
      if (msg.includes("ENOTFOUND") || msg.includes("fetch failed")) {
        markServerSupabaseUnhealthy(true);
      }
    }
    return res as T | null;
  } catch {
    markServerSupabaseUnhealthy(true);
    return null;
  }
}

export function getServerSupabase() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://haeospomrrhjhkyxyfpq.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU";
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      fetch: (input, init) => {
        const controller = new AbortController();
        const timeout = setTimeout(
          () => controller.abort(),
          hasCustomServerSupabaseEnv() ? 1800 : 800
        );
        if (init?.signal) {
          init.signal.addEventListener("abort", () => controller.abort(), { once: true });
        }
        return fetch(input, { ...init, signal: controller.signal }).finally(() =>
          clearTimeout(timeout)
        );
      },
    },
  });
}

function mapSupabaseMediaForSEO(d: any) {
  const extra = d.subtitles && typeof d.subtitles === "object" ? d.subtitles : {};
  return {
    id: d.id,
    title: d.title,
    type: d.type === "TV_SHOW" ? "TV" : d.type,
    imageUrl: d.image_url,
    bannerUrl: d.banner_url,
    description: d.description,
    year: d.year,
    releaseDate: extra.releaseDate || undefined,
    rating: d.rating,
    genre: d.genre,
    genres: extra.genres,
    slug: d.custom_slug,
    videoUrl: d.stream_url,
    cast: d.cast_list,
    seoTitle: extra.seoTitle || undefined,
    metaDescription: extra.metaDescription || undefined,
    keywords: extra.keywords || undefined,
    schemaMarkup: extra.schemaMarkup || undefined,
  };
}

export async function fetchMediaItemForSEO(idOrSlug: string): Promise<any | null> {
  // 1. Check Supabase primary database first
  const bySlugRes: any = await runSupabaseWithTimeout(async (supabase) =>
    supabase.from("media").select("*").eq("custom_slug", idOrSlug).maybeSingle()
  );
  if (bySlugRes?.data) {
    return mapSupabaseMediaForSEO(bySlugRes.data);
  }
  if (!shouldSkipServerSupabase()) {
    const byIdRes: any = await runSupabaseWithTimeout(async (supabase) =>
      supabase.from("media").select("*").eq("id", idOrSlug).maybeSingle()
    );
    if (byIdRes?.data) {
      return mapSupabaseMediaForSEO(byIdRes.data);
    }
  }

  // 2. Fallback to Firestore
  const db = getServerFirestore();
  if (db) {
    try {
      if (idOrSlug.length === 20) {
        const docRef = doc(db, "media", idOrSlug);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() };
        }
      }
      const slugQuery = query(
        collection(db, "media"),
        where("slug", "==", idOrSlug),
        limit(1)
      );
      const slugSnap = await getDocs(slugQuery);
      if (!slugSnap.empty) {
        return { id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() };
      }
    } catch (err) {
      console.error("Server Firestore fetchMediaItemForSEO error:", err);
    }
  }

  return null;
}

export async function fetchCollectionForSEO(slugOrId: string): Promise<any | null> {
  // 1. Check Supabase collections table first
  const bySlugRes: any = await runSupabaseWithTimeout(async (supabase) =>
    supabase.from("collections").select("*").eq("slug", slugOrId).maybeSingle()
  );
  if (bySlugRes?.data) {
    const bySlug = bySlugRes.data;
    return {
      id: bySlug.id,
      title: bySlug.title,
      slug: bySlug.slug,
      description: bySlug.description,
      backdropUrl: bySlug.backdrop_url,
      posterUrl: bySlug.poster_url,
      category: bySlug.category,
      featured: bySlug.featured,
      itemIds: bySlug.item_ids || [],
    };
  }
  if (!shouldSkipServerSupabase()) {
    const byIdRes: any = await runSupabaseWithTimeout(async (supabase) =>
      supabase.from("collections").select("*").eq("id", slugOrId).maybeSingle()
    );
    if (byIdRes?.data) {
      const byId = byIdRes.data;
      return {
        id: byId.id,
        title: byId.title,
        slug: byId.slug,
        description: byId.description,
        backdropUrl: byId.backdrop_url,
        posterUrl: byId.poster_url,
        category: byId.category,
        featured: byId.featured,
        itemIds: byId.item_ids || [],
      };
    }
  }

  // 2. Fallback to Firestore
  const db = getServerFirestore();
  if (db) {
    try {
      const slugQuery = query(
        collection(db, "collections"),
        where("slug", "==", slugOrId),
        limit(1)
      );
      const slugSnap = await getDocs(slugQuery);
      if (!slugSnap.empty) {
        return { id: slugSnap.docs[0].id, ...slugSnap.docs[0].data() };
      }
    } catch (err) {
      console.error("Server Firestore fetchCollectionForSEO error:", err);
    }
  }
  return null;
}

function parseBooleanFlag(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1";
  }
  return value === 1;
}

function toSummaryMediaItem(raw: any): MediaItem {
  const extra = raw.subtitles && typeof raw.subtitles === "object" ? raw.subtitles : {};
  const normalizedType: "MOVIE" | "TV" =
    raw.type === "TV" || raw.type === "TV_SHOW" ? "TV" : "MOVIE";
  const rawGenres = raw.genres ?? raw.itemGenres ?? extra.genres;
  const genres =
    Array.isArray(rawGenres) && rawGenres.length > 0
      ? rawGenres
      : raw.genre
        ? String(raw.genre)
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean)
        : [];
  const releaseDate = raw.release_date || raw.releaseDate || extra.releaseDate || "";

  const rawCreatedAt = raw.created_at ?? raw.createdAt;
  const createdAtMillis = getServerCreatedTimestamp(rawCreatedAt);

  return {
    id: String(raw.id),
    title: raw.title || "Untitled",
    type: normalizedType,
    imageUrl: raw.image_url || raw.imageUrl || "",
    bannerUrl: raw.banner_url || raw.bannerUrl || "",
    rating: raw.rating ? String(raw.rating) : "",
    year: raw.year ? String(raw.year) : releaseDate ? String(releaseDate).slice(0, 4) : "",
    releaseDate,
    duration: raw.duration || extra.duration || "",
    quality: raw.quality || "HD",
    genre: raw.genre || genres[0] || "",
    genres,
    country: raw.country || "",
    network: raw.network || "",
    language: raw.language || extra.language || "",
    description: raw.description || "",
    slug: raw.custom_slug || raw.slug || "",
    isUpcoming: parseBooleanFlag(raw.is_upcoming ?? raw.isUpcoming ?? extra.isUpcoming),
    status: (raw.status || raw.itemStatus || extra.status || "Published") as "Published" | "Draft",
    trending: parseBooleanFlag(raw.trending),
    featured: parseBooleanFlag(raw.featured),
    createdAt: createdAtMillis > 0 ? new Date(createdAtMillis).toISOString() : undefined,
    _isSummary: true,
  };
}

function getServerReleaseTimestamp(item: Pick<MediaItem, "releaseDate" | "year">): number {
  const rd = String(item.releaseDate || "").trim();
  if (rd) {
    const parsed = Date.parse(rd);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const yearMatch = /\b(19|20)\d{2}\b/.exec(String(item.year || ""));
  if (yearMatch) {
    const parsedYear = Date.parse(`${yearMatch[0]}-01-01`);
    if (!Number.isNaN(parsedYear)) return parsedYear;
  }
  return 0;
}

function getServerCreatedTimestamp(createdAt: any): number {
  if (!createdAt) return 0;
  if (typeof createdAt?.toMillis === "function") return createdAt.toMillis();
  if (typeof createdAt?.seconds === "number") return createdAt.seconds * 1000;
  const parsed = Date.parse(String(createdAt));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareServerMediaDesc(a: MediaItem, b: MediaItem): number {
  const diff = getServerReleaseTimestamp(b) - getServerReleaseTimestamp(a);
  if (diff !== 0) return diff;
  return getServerCreatedTimestamp(b.createdAt) - getServerCreatedTimestamp(a.createdAt);
}

async function fetchHomeTrendingMediaUncached(): Promise<MediaItem[]> {
  const items: MediaItem[] = [];

  const result: any = await runSupabaseWithTimeout(
    async (supabase) =>
      supabase
        .from("media")
        .select("id, title, type, image_url, rating, year, quality, custom_slug, featured, trending, created_at")
        .order("created_at", { ascending: false })
        .limit(40),
    900
  );
  if (result?.data && Array.isArray(result.data) && result.data.length > 0) {
    for (const row of result.data) {
      const mapped = toSummaryMediaItem(row);
      if (mapped.status !== "Draft" && mapped.imageUrl) {
        items.push(mapped);
      }
    }
  }

  if (items.length === 0) {
    const db = getServerFirestore();
    if (db) {
      try {
        const snap = await Promise.race([
          getDocs(query(collection(db, "media"), limit(40))),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
        if (snap) {
          snap.forEach((docSnapshot) => {
            const mapped = toSummaryMediaItem({ id: docSnapshot.id, ...docSnapshot.data() });
            if (mapped.status !== "Draft" && mapped.imageUrl) {
              items.push(mapped);
            }
          });
        }
      } catch {
        // Ignore server fallback errors
      }
    }
  }

  return items
    .sort((a, b) => parseFloat(String(b.rating) || "0") - parseFloat(String(a.rating) || "0"))
    .slice(0, 12);
}

export const fetchHomeTrendingMedia = unstable_cache(
  fetchHomeTrendingMediaUncached,
  ["home-trending-media-v2"],
  { revalidate: 60 }
);

async function fetchCatalogInitialMediaUncached(typeFilter?: "MOVIE" | "TV"): Promise<MediaItem[]> {
  const items: MediaItem[] = [];

  const result: any = await runSupabaseWithTimeout(async (supabase) => {
    let q = supabase
      .from("media")
      .select(
        "id, title, type, image_url, banner_url, rating, year, quality, genre, country, network, description, custom_slug, featured, trending, created_at, releaseDate:subtitles->>releaseDate, duration:subtitles->>duration, isUpcoming:subtitles->isUpcoming, itemStatus:subtitles->>status, language:subtitles->>language, itemGenres:subtitles->genres"
      )
      .order("created_at", { ascending: false })
      .limit(80);
    if (typeFilter === "MOVIE") {
      q = q.eq("type", "MOVIE");
    }
    return q;
  }, 900);

  if (result?.data && Array.isArray(result.data) && result.data.length > 0) {
    for (const row of result.data) {
      const mapped = toSummaryMediaItem(row);
      if (mapped.status === "Draft") continue;
      if (typeFilter && mapped.type !== typeFilter) continue;
      items.push(mapped);
    }
  }

  if (items.length === 0) {
    const db = getServerFirestore();
    if (db) {
      try {
        const snap = await Promise.race([
          getDocs(query(collection(db, "media"), limit(80))),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
        if (snap) {
          snap.forEach((docSnapshot) => {
            const mapped = toSummaryMediaItem({ id: docSnapshot.id, ...docSnapshot.data() });
            if (mapped.status === "Draft") return;
            if (typeFilter && mapped.type !== typeFilter) return;
            items.push(mapped);
          });
        }
      } catch {
        // Ignore server fallback errors
      }
    }
  }

  return items.sort(compareServerMediaDesc).slice(0, 48);
}

const fetchCatalogAllCached = unstable_cache(
  () => fetchCatalogInitialMediaUncached(),
  ["catalog-initial-all-v2"],
  { revalidate: 60 }
);

const fetchCatalogMoviesCached = unstable_cache(
  () => fetchCatalogInitialMediaUncached("MOVIE"),
  ["catalog-initial-movie-v2"],
  { revalidate: 60 }
);

const fetchCatalogTvCached = unstable_cache(
  () => fetchCatalogInitialMediaUncached("TV"),
  ["catalog-initial-tv-v2"],
  { revalidate: 60 }
);

export async function fetchCatalogInitialMedia(typeFilter?: "MOVIE" | "TV"): Promise<MediaItem[]> {
  if (typeFilter === "MOVIE") return fetchCatalogMoviesCached();
  if (typeFilter === "TV") return fetchCatalogTvCached();
  return fetchCatalogAllCached();
}
