import type { MediaItem, Season } from '@/types';

export interface MediaIdentityCandidate {
  id?: string;
  type?: string;
  title?: string;
  year?: string | number | null;
  releaseDate?: string | null;
  tmdbId?: string | number | null;
  slug?: string | null;
}

export function normalizeMediaTypeValue(type?: string | null): 'MOVIE' | 'TV' {
  return type === 'TV' || type === 'TV_SHOW' ? 'TV' : 'MOVIE';
}

export function normalizeCanonicalTitle(title?: string | null): string {
  return String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCanonicalYear(
  year?: string | number | null,
  releaseDate?: string | null
): string {
  const rawYear = String(year || '').trim();
  const yearMatch = /\b(19|20)\d{2}\b/.exec(rawYear);
  if (yearMatch) return yearMatch[0];

  const rawRd = String(releaseDate || '').trim();
  const rdMatch = /\b(19|20)\d{2}\b/.exec(rawRd);
  if (rdMatch) return rdMatch[0];

  return '';
}

export function normalizeCanonicalTmdbId(tmdbId?: string | number | null): string {
  const clean = String(tmdbId || '').trim();
  return clean;
}

export function normalizeCanonicalSlug(slug?: string | null): string {
  return String(slug || '').trim().toLowerCase();
}

export function stripQualityFromSlug(slug?: string | null): string {
  return normalizeCanonicalSlug(slug).replace(/-(hd|cam|4k|sd|ts|uhd|fhd)$/i, '');
}

export function getCanonicalMediaKeys(candidate: MediaIdentityCandidate): string[] {
  const normType = normalizeMediaTypeValue(candidate.type);
  const normTitle = normalizeCanonicalTitle(candidate.title);
  const normYear = normalizeCanonicalYear(candidate.year, candidate.releaseDate);
  const normTmdb = normalizeCanonicalTmdbId(candidate.tmdbId);
  const normSlug = normalizeCanonicalSlug(candidate.slug);
  const baseSlug = stripQualityFromSlug(candidate.slug);

  const keys: string[] = [];
  if (normTmdb) keys.push(`${normType}:tmdb:${normTmdb}`);
  if (normTitle) {
    keys.push(`${normType}:title:${normTitle}::${normYear}`);
    if (!normYear) keys.push(`${normType}:titleonly:${normTitle}`);
  }
  if (normSlug) keys.push(`${normType}:slug:${normSlug}`);
  if (baseSlug && baseSlug !== normSlug) keys.push(`${normType}:baseslug:${baseSlug}`);
  return keys;
}

export function isSameMediaIdentity(
  a: MediaIdentityCandidate,
  b: MediaIdentityCandidate
): boolean {
  const typeA = normalizeMediaTypeValue(a.type);
  const typeB = normalizeMediaTypeValue(b.type);
  if (typeA !== typeB) return false;

  const tmdbA = normalizeCanonicalTmdbId(a.tmdbId);
  const tmdbB = normalizeCanonicalTmdbId(b.tmdbId);
  if (tmdbA && tmdbB) {
    return tmdbA === tmdbB;
  }

  const slugA = normalizeCanonicalSlug(a.slug);
  const slugB = normalizeCanonicalSlug(b.slug);
  if (slugA && slugB && slugA === slugB) {
    return true;
  }

  const titleA = normalizeCanonicalTitle(a.title);
  const titleB = normalizeCanonicalTitle(b.title);
  if (!titleA || !titleB || titleA !== titleB) {
    return false;
  }

  const yearA = normalizeCanonicalYear(a.year, a.releaseDate);
  const yearB = normalizeCanonicalYear(b.year, b.releaseDate);
  if (!yearA || !yearB) return true;
  if (yearA === yearB) return true;

  const numA = Number(yearA);
  const numB = Number(yearB);
  if (!Number.isNaN(numA) && !Number.isNaN(numB) && Math.abs(numA - numB) <= 1) {
    return true;
  }

  return false;
}

export function findMatchingDuplicate<T extends MediaIdentityCandidate>(
  candidate: MediaIdentityCandidate,
  items: T[],
  excludeId?: string
): T | null {
  for (const item of items) {
    if (excludeId && item.id && item.id === excludeId) continue;
    if (isSameMediaIdentity(candidate, item)) {
      return item;
    }
  }
  return null;
}

function countNonEmptyValues(obj?: Record<string, any> | null): number {
  if (!obj || typeof obj !== 'object') return 0;
  let count = 0;
  for (const val of Object.values(obj)) {
    if (typeof val === 'string' && val.trim()) count += 1;
  }
  return count;
}

function countEpisodes(seasons?: Season[]): number {
  if (!Array.isArray(seasons)) return 0;
  let total = 0;
  for (const s of seasons) {
    if (Array.isArray(s?.episodes)) {
      total += s.episodes.length;
    }
  }
  return total;
}

function getTimestampMillis(val: any): number {
  if (!val) return 0;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = Date.parse(String(val));
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function scoreMediaRecordCompleteness(item: MediaItem): number {
  let score = 0;
  if (item.status !== 'Draft') score += 1000;
  if (!item._isSummary) score += 200;
  score += countNonEmptyValues(item.players) * 50;
  score += countNonEmptyValues(item.downloads) * 30;
  if (item.videoUrl?.trim()) score += 45;
  if (Array.isArray(item.seasons) && item.seasons.length > 0) {
    score += 100 + countEpisodes(item.seasons) * 5;
  }
  if (normalizeCanonicalTmdbId(item.tmdbId)) score += 40;
  if (item.trailerUrl?.trim()) score += 20;
  if (item.bannerUrl?.trim()) score += 15;
  if (item.imageUrl?.trim()) score += 15;
  if (item.description?.trim()) score += 15;
  if (Array.isArray(item.cast) && item.cast.length > 0) score += 10;
  if (item.featured) score += 5;
  if (item.trending) score += 5;
  return score;
}

function mergePlayersMaps(
  primaryPlayers?: MediaItem['players'],
  otherPlayers?: MediaItem['players']
): MediaItem['players'] | undefined {
  const base = primaryPlayers && typeof primaryPlayers === 'object' ? { ...primaryPlayers } : {};
  const extra = otherPlayers && typeof otherPlayers === 'object' ? otherPlayers : {};
  let hasAny = Object.values(base).some((v) => typeof v === 'string' && v.trim());

  for (const [k, v] of Object.entries(extra)) {
    if (typeof v === 'string' && v.trim() && !String((base as any)[k] || '').trim()) {
      (base as any)[k] = v.trim();
      hasAny = true;
    }
  }

  return hasAny ? base : undefined;
}

function mergeDownloadsMaps(
  primaryDownloads?: MediaItem['downloads'],
  otherDownloads?: MediaItem['downloads']
): MediaItem['downloads'] | undefined {
  const base =
    primaryDownloads && typeof primaryDownloads === 'object' ? { ...primaryDownloads } : {};
  const extra = otherDownloads && typeof otherDownloads === 'object' ? otherDownloads : {};
  let hasAny = Object.values(base).some((v) => typeof v === 'string' && v.trim());

  for (const [k, v] of Object.entries(extra)) {
    if (typeof v === 'string' && v.trim() && !String((base as any)[k] || '').trim()) {
      (base as any)[k] = v.trim();
      hasAny = true;
    }
  }

  return hasAny ? base : undefined;
}

export function mergeMediaRecords(primary: MediaItem, duplicates: MediaItem[]): {
  merged: MediaItem;
  changed: boolean;
} {
  let changed = false;
  const merged: MediaItem = {
    ...primary,
    players: primary.players ? { ...primary.players } : undefined,
    downloads: primary.downloads ? { ...primary.downloads } : undefined,
    seasons: Array.isArray(primary.seasons) ? [...primary.seasons] : [],
    cast: Array.isArray(primary.cast) ? [...primary.cast] : [],
    genres: Array.isArray(primary.genres) ? [...primary.genres] : [],
  };

  for (const dup of duplicates) {
    const stringFields: (keyof MediaItem)[] = [
      'tmdbId',
      'videoUrl',
      'trailerUrl',
      'imageUrl',
      'bannerUrl',
      'description',
      'year',
      'releaseDate',
      'duration',
      'rating',
      'language',
      'country',
      'network',
      'genre',
      'slug',
      'subtitleUrl',
      'subtitle_vtt',
      'seoTitle',
      'metaDescription',
      'articleBody',
      'schemaMarkup',
    ];

    for (const field of stringFields) {
      const curVal = String((merged as any)[field] || '').trim();
      const dupVal = String((dup as any)[field] || '').trim();
      if (!curVal && dupVal) {
        (merged as any)[field] = dupVal;
        changed = true;
      }
    }

    if ((!merged.genres || merged.genres.length === 0) && Array.isArray(dup.genres) && dup.genres.length > 0) {
      merged.genres = [...dup.genres];
      changed = true;
    }
    if ((!merged.cast || merged.cast.length === 0) && Array.isArray(dup.cast) && dup.cast.length > 0) {
      merged.cast = [...dup.cast];
      changed = true;
    }

    const nextPlayers = mergePlayersMaps(merged.players, dup.players);
    if (
      nextPlayers &&
      countNonEmptyValues(nextPlayers) > countNonEmptyValues(merged.players)
    ) {
      merged.players = nextPlayers;
      changed = true;
    }

    const nextDownloads = mergeDownloadsMaps(merged.downloads, dup.downloads);
    if (
      nextDownloads &&
      countNonEmptyValues(nextDownloads) > countNonEmptyValues(merged.downloads)
    ) {
      merged.downloads = nextDownloads;
      changed = true;
    }

    if (
      normalizeMediaTypeValue(merged.type) === 'TV' &&
      countEpisodes(dup.seasons) > countEpisodes(merged.seasons)
    ) {
      merged.seasons = dup.seasons ? [...dup.seasons] : [];
      changed = true;
    }

    if (merged.status === 'Draft' && dup.status === 'Published') {
      merged.status = 'Published';
      changed = true;
    }
    if (!merged.featured && dup.featured) {
      merged.featured = true;
      changed = true;
    }
    if (!merged.trending && dup.trending) {
      merged.trending = true;
      changed = true;
    }
  }

  return { merged, changed };
}

export interface DuplicateMediaGroup {
  primary: MediaItem;
  mergedPrimary: MediaItem;
  primaryNeedsUpdate: boolean;
  duplicates: MediaItem[];
}

export function groupDuplicateMediaItems(items: MediaItem[]): DuplicateMediaGroup[] {
  const validItems = items.filter((item) => item && item.id && item.title);
  if (validItems.length < 2) return [];

  const n = validItems.length;
  const parent = Array.from({ length: n }, (_, i) => i);

  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  // Bucket by TMDB ID, exact slug, and normalized title so comparison stays fast even for thousands of rows
  const byTmdb = new Map<string, number[]>();
  const byTitle = new Map<string, number[]>();
  const bySlug = new Map<string, number[]>();

  for (let i = 0; i < n; i++) {
    const item = validItems[i];
    const normType = normalizeMediaTypeValue(item.type);
    const tmdb = normalizeCanonicalTmdbId(item.tmdbId);
    const title = normalizeCanonicalTitle(item.title);
    const slug = normalizeCanonicalSlug(item.slug);

    if (tmdb) {
      const k = `${normType}:${tmdb}`;
      const list = byTmdb.get(k) || [];
      list.push(i);
      byTmdb.set(k, list);
    }
    if (title) {
      const k = `${normType}:${title}`;
      const list = byTitle.get(k) || [];
      list.push(i);
      byTitle.set(k, list);
    }
    if (slug) {
      const k = `${normType}:${slug}`;
      const list = bySlug.get(k) || [];
      list.push(i);
      bySlug.set(k, list);
    }
  }

  for (const indices of byTmdb.values()) {
    for (let j = 1; j < indices.length; j++) {
      union(indices[0], indices[j]);
    }
  }

  for (const indices of bySlug.values()) {
    for (let j = 1; j < indices.length; j++) {
      if (isSameMediaIdentity(validItems[indices[0]], validItems[indices[j]])) {
        union(indices[0], indices[j]);
      }
    }
  }

  for (const indices of byTitle.values()) {
    if (indices.length < 2) continue;
    for (let a = 0; a < indices.length; a++) {
      for (let b = a + 1; b < indices.length; b++) {
        if (isSameMediaIdentity(validItems[indices[a]], validItems[indices[b]])) {
          union(indices[a], indices[b]);
        }
      }
    }
  }

  const buckets = new Map<number, MediaItem[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = buckets.get(root) || [];
    list.push(validItems[i]);
    buckets.set(root, list);
  }

  const groups: DuplicateMediaGroup[] = [];
  for (const groupItems of buckets.values()) {
    if (groupItems.length < 2) continue;

    // Sort descending by completeness, then keep earliest created entry on tie
    const sorted = [...groupItems].sort((a, b) => {
      const scoreDiff = scoreMediaRecordCompleteness(b) - scoreMediaRecordCompleteness(a);
      if (scoreDiff !== 0) return scoreDiff;
      const timeA = getTimestampMillis(a.createdAt);
      const timeB = getTimestampMillis(b.createdAt);
      if (timeA && timeB && timeA !== timeB) return timeA - timeB;
      return String(a.id).localeCompare(String(b.id));
    });

    const [primary, ...duplicates] = sorted;
    const { merged, changed } = mergeMediaRecords(primary, duplicates);

    groups.push({
      primary,
      mergedPrimary: merged,
      primaryNeedsUpdate: changed,
      duplicates,
    });
  }

  return groups;
}

export function deduplicateMediaList(items: MediaItem[]): MediaItem[] {
  if (items.length < 2) return items;
  const groups = groupDuplicateMediaItems(items);
  if (groups.length === 0) return items;

  const replacementById = new Map<string, MediaItem>();
  const dropIds = new Set<string>();
  for (const g of groups) {
    replacementById.set(g.primary.id, g.mergedPrimary);
    for (const d of g.duplicates) {
      dropIds.add(d.id);
    }
  }

  const result: MediaItem[] = [];
  for (const item of items) {
    if (dropIds.has(item.id)) continue;
    result.push(replacementById.get(item.id) || item);
  }
  return result;
}
