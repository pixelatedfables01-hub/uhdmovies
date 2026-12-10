const VIDRIFT_BASE = "https://embed.vidrift.net";

export function cleanVidRiftId(rawId?: string | number | null): string {
  if (rawId === undefined || rawId === null) return "";
  return String(rawId).trim().replace(/[^0-9]/g, "");
}

export function getVidRiftMovieUrl(tmdbId?: string | number | null): string {
  const id = cleanVidRiftId(tmdbId);
  if (!id) return "";
  return `${VIDRIFT_BASE}/embed/movie/${id}`;
}

export function getVidRiftTvUrl(
  tmdbId?: string | number | null,
  season: number = 1,
  episode: number = 1
): string {
  const id = cleanVidRiftId(tmdbId);
  if (!id) return "";
  const s = Math.max(1, Number(season) || 1);
  const e = Math.max(1, Number(episode) || 1);
  return `${VIDRIFT_BASE}/embed/tv/${id}/${s}/${e}`;
}

export function normalizeVidRiftUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const normalized = trimmed.replace(
    /^https?:\/\/(?:www\.)?vidrift\.net\/embed\//i,
    `${VIDRIFT_BASE}/embed/`
  );

  try {
    const parsed = new URL(normalized);
    if (!/^(embed\.)?vidrift\.net$/i.test(parsed.hostname)) {
      return trimmed;
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function withVidRiftParams(rawUrl: string): string {
  const clean = normalizeVidRiftUrl(rawUrl);
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has("brandColor")) {
      parsed.searchParams.set("brandColor", "16a34a");
    }
    if (!parsed.searchParams.has("brand")) {
      parsed.searchParams.set("brand", "UHDMovies");
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
