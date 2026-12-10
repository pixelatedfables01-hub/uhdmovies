import fs from "fs";
import path from "path";
import type { MediaItem } from "@/types";
import {
  findMatchingDuplicate,
  groupDuplicateMediaItems,
  mergeMediaRecords,
  normalizeMediaTypeValue,
} from "./media-dedupe";

const DATA_DIR = path.resolve(process.cwd(), ".data");
const MEDIA_FILE = path.join(DATA_DIR, "media-catalog.json");
let memoryMediaFallback: MediaItem[] = [];

export class DuplicateMediaError extends Error {
  existingItem: MediaItem;
  constructor(message: string, existingItem: MediaItem) {
    super(message);
    this.name = "DuplicateMediaError";
    this.existingItem = existingItem;
  }
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeStoredItem(raw: any): MediaItem | null {
  if (!raw || typeof raw !== "object") return null;
  const id = String(raw.id || "").trim();
  const title = String(raw.title || "").trim();
  if (!id || !title) return null;

  const normalizedType: "MOVIE" | "TV" = normalizeMediaTypeValue(raw.type);

  const genres = Array.isArray(raw.genres)
    ? raw.genres.filter(Boolean)
    : raw.genre
      ? String(raw.genre)
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean)
      : [];

  const releaseDate = String(raw.releaseDate || raw.release_date || "");
  const year = String(
    raw.year || (releaseDate.length >= 4 ? releaseDate.slice(0, 4) : "")
  );

  return {
    id,
    title,
    type: normalizedType,
    imageUrl: String(raw.imageUrl || raw.image_url || ""),
    bannerUrl: String(raw.bannerUrl || raw.banner_url || ""),
    heroUrl: raw.heroUrl || raw.hero_url || undefined,
    videoUrl: String(raw.videoUrl || raw.stream_url || ""),
    trailerUrl: String(raw.trailerUrl || raw.trailer_url || ""),
    tmdbId: raw.tmdbId ? String(raw.tmdbId).trim() : "",
    subtitleUrl: String(raw.subtitleUrl || ""),
    subtitle_vtt: String(raw.subtitle_vtt || ""),
    rating: String(raw.rating || ""),
    year,
    releaseDate,
    quality: String(raw.quality || "HD"),
    genre: String(raw.genre || genres[0] || ""),
    genres,
    country: String(raw.country || ""),
    network: String(raw.network || ""),
    description: String(raw.description || ""),
    duration: String(raw.duration || ""),
    language: String(raw.language || ""),
    cast: Array.isArray(raw.cast)
      ? raw.cast
      : Array.isArray(raw.cast_list)
        ? raw.cast_list
        : [],
    seasons: Array.isArray(raw.seasons) ? raw.seasons : [],
    featured: Boolean(raw.featured),
    trending: Boolean(raw.trending),
    isUpcoming: Boolean(raw.isUpcoming ?? raw.is_upcoming),
    status: raw.status === "Draft" ? "Draft" : "Published",
    slug: String(raw.slug || raw.custom_slug || ""),
    seoTitle: raw.seoTitle ? String(raw.seoTitle) : undefined,
    metaDescription: raw.metaDescription ? String(raw.metaDescription) : undefined,
    keywords: Array.isArray(raw.keywords) ? raw.keywords : undefined,
    articleBody: raw.articleBody ? String(raw.articleBody) : undefined,
    schemaMarkup: raw.schemaMarkup ? String(raw.schemaMarkup) : undefined,
    players: raw.players && typeof raw.players === "object" ? raw.players : undefined,
    downloads:
      raw.downloads && typeof raw.downloads === "object" ? raw.downloads : undefined,
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
    _isSummary: false,
  };
}

export function readLocalMediaItems(): MediaItem[] {
  try {
    if (typeof fs?.existsSync !== "function" || !fs.existsSync(MEDIA_FILE)) {
      return memoryMediaFallback;
    }
    const raw = fs.readFileSync(MEDIA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return memoryMediaFallback;
    const items: MediaItem[] = [];
    const seen = new Set<string>();
    for (const entry of parsed) {
      const normalized = normalizeStoredItem(entry);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        items.push(normalized);
      }
    }
    memoryMediaFallback = items;
    return items;
  } catch {
    return memoryMediaFallback;
  }
}

export function writeLocalMediaItems(items: MediaItem[]): void {
  memoryMediaFallback = items;
  try {
    ensureDataDir();
    const tmpFile = `${MEDIA_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(items, null, 2), "utf8");
    fs.renameSync(tmpFile, MEDIA_FILE);
  } catch {
    // Ephemeral/read-only runtimes (e.g., Cloudflare Workers) fall back to memoryMediaFallback
  }
}

export function findLocalMediaItem(
  idOrSlug: string,
  expectedType?: "MOVIE" | "TV"
): MediaItem | null {
  const clean = String(idOrSlug || "").trim();
  if (!clean) return null;
  const items = readLocalMediaItems();
  const pool = expectedType
    ? items.filter((item) => item.type === expectedType)
    : items;

  const findInList = (list: MediaItem[]) =>
    list.find((item) => item.tmdbId && String(item.tmdbId).trim() === clean) ||
    list.find((item) => item.id === clean) ||
    list.find((item) => item.slug && item.slug === clean) ||
    null;

  return findInList(pool) || (expectedType ? findInList(items) : null);
}

export function upsertLocalMediaItem(
  rawItem: any,
  options?: { onDuplicate?: "throw" | "skip" | "update" }
): MediaItem {
  const items = readLocalMediaItems();
  const id =
    String(rawItem?.id || "").trim() ||
    `media_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  const existingIdx = items.findIndex((i) => i.id === id);
  const createdAt =
    (existingIdx >= 0 ? items[existingIdx].createdAt : undefined) ||
    rawItem?.createdAt ||
    new Date().toISOString();

  const normalized = normalizeStoredItem({
    ...(existingIdx >= 0 ? items[existingIdx] : {}),
    ...rawItem,
    id,
    createdAt,
  });

  if (!normalized) {
    throw new Error("Title is required to save media item.");
  }

  const duplicateMatch = findMatchingDuplicate(
    normalized,
    items,
    existingIdx >= 0 ? id : undefined
  );

  if (duplicateMatch) {
    const mode = options?.onDuplicate || "throw";
    if (existingIdx < 0 && mode === "skip") {
      return duplicateMatch;
    }
    if (existingIdx < 0 && mode === "update") {
      const dupIdx = items.findIndex((i) => i.id === duplicateMatch.id);
      const { merged } = mergeMediaRecords(duplicateMatch, [
        { ...normalized, id: duplicateMatch.id },
      ]);
      const updated: MediaItem = {
        ...merged,
        ...normalized,
        id: duplicateMatch.id,
        createdAt: duplicateMatch.createdAt || normalized.createdAt,
        players: {
          ...(duplicateMatch.players || {}),
          ...(normalized.players || {}),
        },
        seasons:
          Array.isArray(normalized.seasons) && normalized.seasons.length > 0
            ? normalized.seasons
            : duplicateMatch.seasons || [],
      };
      if (dupIdx >= 0) {
        items[dupIdx] = updated;
        writeLocalMediaItems(items);
      }
      return updated;
    }

    const typeLabel = normalized.type === "TV" ? "TV Show" : "Movie";
    throw new DuplicateMediaError(
      `A ${typeLabel} named "${duplicateMatch.title}" already exists.`,
      duplicateMatch
    );
  }

  if (existingIdx >= 0) {
    items[existingIdx] = normalized;
  } else {
    items.unshift(normalized);
  }

  writeLocalMediaItems(items);
  return normalized;
}

export function deleteLocalMediaItem(id: string): boolean {
  const items = readLocalMediaItems();
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) {
    return false;
  }
  writeLocalMediaItems(next);
  return true;
}

export function deduplicateLocalMediaCatalog(): {
  removedCount: number;
  keptCount: number;
  removedIds: string[];
  removedTitles: string[];
} {
  const items = readLocalMediaItems();
  const groups = groupDuplicateMediaItems(items);
  if (groups.length === 0) {
    return {
      removedCount: 0,
      keptCount: items.length,
      removedIds: [],
      removedTitles: [],
    };
  }

  const replacementById = new Map<string, MediaItem>();
  const dropIds = new Set<string>();
  const removedIds: string[] = [];
  const removedTitles: string[] = [];

  for (const g of groups) {
    replacementById.set(g.primary.id, g.mergedPrimary);
    for (const dup of g.duplicates) {
      dropIds.add(dup.id);
      removedIds.push(dup.id);
      removedTitles.push(dup.title);
    }
  }

  const cleaned = items
    .filter((item) => !dropIds.has(item.id))
    .map((item) => replacementById.get(item.id) || item);

  writeLocalMediaItems(cleaned);

  return {
    removedCount: removedIds.length,
    keptCount: cleaned.length,
    removedIds,
    removedTitles,
  };
}
