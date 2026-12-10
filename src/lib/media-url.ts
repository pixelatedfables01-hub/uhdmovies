import type { MediaItem } from "../types";

export function normalizeTmdbId(tmdbId?: string | number | null): string {
  return String(tmdbId ?? "")
    .trim()
    .replace(/[^0-9]/g, "");
}

export function normalizeMediaTypeSegment(type?: string | null): "movie" | "tv" {
  const normalized = String(type || "").trim().toLowerCase();
  if (normalized === "tv" || normalized === "series" || normalized === "tv_show") {
    return "tv";
  }
  return "movie";
}

export function getMediaUrlSegment(
  item: Pick<MediaItem, "id" | "slug" | "tmdbId">
): string {
  const cleanTmdb = normalizeTmdbId(item?.tmdbId);
  if (cleanTmdb) return cleanTmdb;
  return String(item?.slug || item?.id || "").trim();
}

export function getMediaPath(
  item: Pick<MediaItem, "id" | "type" | "slug" | "tmdbId">
): string {
  const routeSegment = normalizeMediaTypeSegment(item?.type);
  const identifier = getMediaUrlSegment(item);
  if (!identifier) return "/";
  return `/${routeSegment}/${encodeURIComponent(identifier)}`;
}

export function matchesMediaRouteIdentifier(
  item: Pick<MediaItem, "id" | "type" | "slug" | "tmdbId">,
  routeId?: string | null,
  expectedType?: "MOVIE" | "TV"
): boolean {
  const cleanRoute = String(routeId || "").trim();
  if (!cleanRoute) return false;
  if (expectedType && item.type !== expectedType) return false;

  const cleanTmdb = normalizeTmdbId(item.tmdbId);
  if (cleanTmdb && cleanTmdb === cleanRoute) return true;
  if (item.id === cleanRoute) return true;
  if (item.slug && item.slug === cleanRoute) return true;
  return false;
}
