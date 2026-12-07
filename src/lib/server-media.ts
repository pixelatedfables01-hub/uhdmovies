import fs from "fs";
import path from "path";
import dns from "dns";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { MediaItem } from "@/types";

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

function mapSupabaseMediaFull(d: any): MediaItem {
  const extra = d.subtitles && typeof d.subtitles === "object" ? d.subtitles : {};
  const normalizedType: "MOVIE" | "TV" =
    d.type === "TV" || d.type === "TV_SHOW" ? "TV" : "MOVIE";
  const rawGenres = d.genres ?? d.itemGenres ?? extra.genres;
  const genres =
    Array.isArray(rawGenres) && rawGenres.length > 0
      ? rawGenres
      : d.genre
        ? String(d.genre)
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean)
        : [];
  const releaseDate = d.release_date || d.releaseDate || extra.releaseDate || "";
  const createdAtMillis = getServerCreatedTimestamp(d.created_at);

  return {
    id: String(d.id),
    title: d.title || "Untitled",
    type: normalizedType,
    imageUrl: d.image_url || "",
    bannerUrl: d.banner_url || extra.bannerUrl || "",
    description: d.description || "",
    year: d.year ? String(d.year) : releaseDate ? String(releaseDate).slice(0, 4) : "",
    releaseDate,
    duration: d.duration || extra.duration || "",
    quality: d.quality || "HD",
    rating: d.rating ? String(d.rating) : "",
    genre: d.genre || genres[0] || "",
    genres,
    country: d.country || "",
    network: d.network || "",
    slug: d.custom_slug || "",
    tmdbId: d.tmdbId || d.tmdb_id || extra.tmdbId || "",
    videoUrl: d.stream_url || "",
    trailerUrl: d.trailerUrl || d.trailer_url || extra.trailerUrl || "",
    subtitleUrl: extra.subtitleUrl || "",
    subtitle_vtt: extra.subtitle_vtt || "",
    language: d.language || extra.language || "",
    cast: Array.isArray(d.cast_list) ? d.cast_list : [],
    seasons: Array.isArray(d.seasons) ? d.seasons : [],
    players: d.players || extra.players || undefined,
    downloads: d.downloads || extra.downloads || undefined,
    featured: parseBooleanFlag(d.featured),
    trending: parseBooleanFlag(d.trending),
    isUpcoming: parseBooleanFlag(d.is_upcoming ?? d.isUpcoming ?? extra.isUpcoming),
    status: (d.status || d.itemStatus || extra.status || "Published") as "Published" | "Draft",
    seoTitle: d.seo_title || extra.seoTitle || undefined,
    metaDescription: d.meta_description || extra.metaDescription || undefined,
    keywords: Array.isArray(d.keywords)
      ? d.keywords
      : Array.isArray(extra.keywords)
        ? extra.keywords
        : undefined,
    articleBody: d.article_body || extra.articleBody || "",
    schemaMarkup: d.schema_markup || extra.schemaMarkup || undefined,
    createdAt: createdAtMillis > 0 ? new Date(createdAtMillis).toISOString() : undefined,
    _isSummary: false,
  };
}

function serializeFirestoreMediaForServer(id: string, raw: any): MediaItem {
  const extra = raw?.subtitles && typeof raw.subtitles === "object" ? raw.subtitles : {};
  const normalizedType: "MOVIE" | "TV" =
    raw?.type === "TV" || raw?.type === "TV_SHOW" ? "TV" : "MOVIE";
  const rawGenres = raw?.genres ?? extra.genres;
  const genres =
    Array.isArray(rawGenres) && rawGenres.length > 0
      ? rawGenres
      : raw?.genre
        ? String(raw.genre)
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean)
        : [];
  const releaseDate = raw?.releaseDate || raw?.release_date || extra.releaseDate || "";
  const createdAtMillis = getServerCreatedTimestamp(raw?.createdAt ?? raw?.created_at);

  return {
    id: String(id),
    title: raw?.title || "Untitled",
    type: normalizedType,
    imageUrl: raw?.imageUrl || raw?.image_url || "",
    bannerUrl: raw?.bannerUrl || raw?.banner_url || extra.bannerUrl || "",
    heroUrl: raw?.heroUrl || raw?.hero_url || undefined,
    rating: raw?.rating ? String(raw.rating) : "",
    year: raw?.year ? String(raw.year) : releaseDate ? String(releaseDate).slice(0, 4) : "",
    releaseDate,
    quality: raw?.quality || "HD",
    genre: raw?.genre || genres[0] || "",
    genres,
    country: raw?.country || "",
    network: raw?.network || "",
    description: raw?.description || "",
    duration: raw?.duration || extra.duration || "",
    cast: Array.isArray(raw?.cast) ? raw.cast : Array.isArray(raw?.cast_list) ? raw.cast_list : [],
    seasons: Array.isArray(raw?.seasons) ? raw.seasons : [],
    featured: parseBooleanFlag(raw?.featured),
    trending: parseBooleanFlag(raw?.trending),
    isUpcoming: parseBooleanFlag(raw?.isUpcoming ?? raw?.is_upcoming ?? extra.isUpcoming),
    status: (raw?.status || extra.status || "Published") as "Published" | "Draft",
    slug: raw?.slug || raw?.custom_slug || "",
    tmdbId: raw?.tmdbId || raw?.tmdb_id || extra.tmdbId || "",
    videoUrl: raw?.videoUrl || raw?.stream_url || "",
    trailerUrl: raw?.trailerUrl || raw?.trailer_url || extra.trailerUrl || "",
    subtitleUrl: raw?.subtitleUrl || extra.subtitleUrl || "",
    subtitle_vtt: raw?.subtitle_vtt || extra.subtitle_vtt || "",
    language: raw?.language || extra.language || "",
    seoTitle: raw?.seoTitle || raw?.seo_title || extra.seoTitle || "",
    metaDescription: raw?.metaDescription || raw?.meta_description || extra.metaDescription || "",
    keywords: Array.isArray(raw?.keywords)
      ? raw.keywords
      : Array.isArray(extra.keywords)
        ? extra.keywords
        : undefined,
    articleBody: raw?.articleBody || raw?.article_body || extra.articleBody || "",
    schemaMarkup: raw?.schemaMarkup || raw?.schema_markup || extra.schemaMarkup || "",
    players: raw?.players || extra.players || undefined,
    downloads: raw?.downloads || extra.downloads || undefined,
    createdAt: createdAtMillis > 0 ? new Date(createdAtMillis).toISOString() : undefined,
    _isSummary: false,
  };
}

const fetchMediaItemCached = unstable_cache(
  async (idOrSlug: string): Promise<MediaItem | null> => {
    // 1. Check Supabase primary database only when custom Supabase env is configured
    if (hasCustomServerSupabaseEnv()) {
      const bySlugRes: any = await runSupabaseWithTimeout(async (supabase) =>
        supabase.from("media").select("*").eq("custom_slug", idOrSlug).maybeSingle()
      );
      if (bySlugRes?.data) {
        return mapSupabaseMediaFull(bySlugRes.data);
      }
      if (!shouldSkipServerSupabase()) {
        const byIdRes: any = await runSupabaseWithTimeout(async (supabase) =>
          supabase.from("media").select("*").eq("id", idOrSlug).maybeSingle()
        );
        if (byIdRes?.data) {
          return mapSupabaseMediaFull(byIdRes.data);
        }
      }
    }

    return null;
  },
  ["watch-media-item-v3"],
  { revalidate: 600, tags: ["media-catalog"] }
);

export const fetchMediaItemForSEO = cache(async (idOrSlug: string): Promise<MediaItem | null> => {
  return fetchMediaItemCached(idOrSlug);
});

export async function fetchCollectionForSEO(slugOrId: string): Promise<any | null> {
  if (hasCustomServerSupabaseEnv()) {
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

const fetchSharedMediaPoolCached = unstable_cache(
  async (): Promise<MediaItem[]> => {
    const items: MediaItem[] = [];

    if (hasCustomServerSupabaseEnv()) {
      const result: any = await runSupabaseWithTimeout(
        async (supabase) =>
          supabase
            .from("media")
            .select(
              "id, title, type, image_url, banner_url, rating, year, quality, genre, country, network, description, custom_slug, featured, trending, created_at, releaseDate:subtitles->>releaseDate, duration:subtitles->>duration, isUpcoming:subtitles->isUpcoming, itemStatus:subtitles->>status, language:subtitles->>language, itemGenres:subtitles->genres"
            )
            .order("created_at", { ascending: false })
            .limit(80),
        900
      );
      if (result?.data && Array.isArray(result.data) && result.data.length > 0) {
        for (const row of result.data) {
          const mapped = toSummaryMediaItem(row);
          if (mapped.status !== "Draft") {
            items.push(mapped);
          }
        }
      }
    }

    return items.sort(compareServerMediaDesc);
  },
  ["shared-media-pool-v2"],
  { revalidate: 600, tags: ["media-catalog"] }
);

export async function fetchHomeTrendingMedia(): Promise<MediaItem[]> {
  const pool = await fetchSharedMediaPoolCached();
  return pool
    .filter((m) => Boolean(m.imageUrl))
    .sort((a, b) => parseFloat(String(b.rating) || "0") - parseFloat(String(a.rating) || "0"))
    .slice(0, 12);
}

export async function fetchCatalogInitialMedia(typeFilter?: "MOVIE" | "TV"): Promise<MediaItem[]> {
  const pool = await fetchSharedMediaPoolCached();
  const filtered = typeFilter ? pool.filter((m) => m.type === typeFilter) : pool;
  return filtered.slice(0, 48);
}

async function fetchRelatedPoolCached(): Promise<MediaItem[]> {
  return fetchSharedMediaPoolCached();
}

function normalizeGenreSet(genreInput: string | string[]): Set<string> {
  const rawList = Array.isArray(genreInput) ? genreInput : [genreInput];
  const out = new Set<string>();
  for (const entry of rawList) {
    if (!entry) continue;
    for (const part of String(entry).split(",")) {
      const clean = part.trim().toLowerCase();
      if (clean) out.add(clean);
    }
  }
  return out;
}

export async function fetchRelatedMediaForServer(
  type: "MOVIE" | "TV",
  genre: string | string[],
  excludeId: string
): Promise<MediaItem[]> {
  let basePool = await fetchRelatedPoolCached();
  if (basePool.length === 0) {
    basePool = await fetchCatalogInitialMedia().catch(() => []);
  }
  const pool = basePool.filter((m) => m.id !== excludeId && m.status !== "Draft");
  if (pool.length === 0) return [];

  const targetGenres = normalizeGenreSet(genre);
  const scoreItem = (candidate: MediaItem): number => {
    let score = 0;
    if (candidate.type === type) score += 2;
    const candidateGenres = normalizeGenreSet(
      candidate.genres && candidate.genres.length > 0 ? candidate.genres : candidate.genre || ""
    );
    let sharedGenres = 0;
    targetGenres.forEach((g) => {
      if (candidateGenres.has(g)) sharedGenres += 1;
    });
    score += sharedGenres * 5;
    const ratingVal = parseFloat(String(candidate.rating || "0")) || 0;
    score += Math.min(ratingVal, 10) * 0.1;
    return score;
  };

  const ranked = [...pool].sort((a, b) => scoreItem(b) - scoreItem(a));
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

export const fetchSiteSettingsForServer = unstable_cache(
  async (): Promise<Record<string, any>> => {
    let fileSettings: Record<string, any> = {};
    try {
      const settingsPath = path.resolve(process.cwd(), ".data", "site-settings.json");
      if (fs.existsSync(settingsPath)) {
        const raw = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
        if (raw && typeof raw === "object") {
          fileSettings = raw;
        }
      }
    } catch {
      // ignore
    }

    let sbSettings: Record<string, any> = {};
    if (hasCustomServerSupabaseEnv()) {
      const sbRes: any = await runSupabaseWithTimeout(
        async (supabase) =>
          supabase.from("settings").select("*").in("id", ["global", "global_extended_v1"]),
        900
      );
      if (sbRes?.data && Array.isArray(sbRes.data)) {
        const globalRow = sbRes.data.find((r: any) => r.id === "global");
        const extendedRow = sbRes.data.find((r: any) => r.id === "global_extended_v1");
        if (globalRow) {
          sbSettings = {
            adDirectLink: globalRow.ad_direct_link || "",
            telegramLink: globalRow.telegram_link || "",
            discordLink: globalRow.discord_link || "",
            facebookLink: globalRow.facebook_link || "",
            adBannerHeader: globalRow.ad_banner_header || "",
            adBannerHeaderMobile: globalRow.ad_banner_header_mobile || "",
            adBannerWatchTop: globalRow.ad_banner_watch_top || "",
            adBannerWatchTopMobile: globalRow.ad_banner_watch_top_mobile || "",
            adBannerWatchBottom: globalRow.ad_banner_watch_bottom || "",
            adBannerWatchBottomMobile: globalRow.ad_banner_watch_bottom_mobile || "",
            adBannerInFeed: globalRow.ad_banner_in_feed || "",
            adBannerInFeedMobile: globalRow.ad_banner_in_feed_mobile || "",
            adBannerFooter: globalRow.ad_banner_footer || "",
            adBannerFooterMobile: globalRow.ad_banner_footer_mobile || "",
            showAdPlaceholders: globalRow.show_ad_placeholders,
          };
        }
        if (
          extendedRow &&
          typeof extendedRow.ad_direct_link === "string" &&
          extendedRow.ad_direct_link.trim().startsWith("{")
        ) {
          try {
            const parsed = JSON.parse(extendedRow.ad_direct_link);
            sbSettings = { ...sbSettings, ...parsed };
          } catch {}
        }
      }
    }

    const merged = {
      adDirectLink: fileSettings.adDirectLink || sbSettings.adDirectLink || "",
      telegramLink: fileSettings.telegramLink || sbSettings.telegramLink || "",
      discordLink: fileSettings.discordLink || sbSettings.discordLink || "",
      facebookLink: fileSettings.facebookLink || sbSettings.facebookLink || "",
      adBannerHeader: fileSettings.adBannerHeader || sbSettings.adBannerHeader || "",
      adBannerHeaderMobile: fileSettings.adBannerHeaderMobile || sbSettings.adBannerHeaderMobile || "",
      adBannerWatchTop: fileSettings.adBannerWatchTop || sbSettings.adBannerWatchTop || "",
      adBannerWatchTopMobile: fileSettings.adBannerWatchTopMobile || sbSettings.adBannerWatchTopMobile || "",
      adBannerWatchBottom: fileSettings.adBannerWatchBottom || sbSettings.adBannerWatchBottom || "",
      adBannerWatchBottomMobile: fileSettings.adBannerWatchBottomMobile || sbSettings.adBannerWatchBottomMobile || "",
      adBannerInFeed: fileSettings.adBannerInFeed || sbSettings.adBannerInFeed || "",
      adBannerInFeedMobile: fileSettings.adBannerInFeedMobile || sbSettings.adBannerInFeedMobile || "",
      adBannerFooter: fileSettings.adBannerFooter || sbSettings.adBannerFooter || "",
      adBannerFooterMobile: fileSettings.adBannerFooterMobile || sbSettings.adBannerFooterMobile || "",
      showAdPlaceholders:
        typeof fileSettings.showAdPlaceholders === "boolean" && fileSettings.updatedAt > 0
          ? fileSettings.showAdPlaceholders
          : typeof sbSettings.showAdPlaceholders === "boolean"
            ? sbSettings.showAdPlaceholders
            : true,
      updatedAt: typeof fileSettings.updatedAt === "number" ? fileSettings.updatedAt : 0,
    };

    return merged;
  },
  ["server-site-settings-v3"],
  { revalidate: 600 }
);
