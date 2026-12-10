const VIDBOLT_BASE = "https://vidbolt.pro";

export function cleanVidBoltId(rawId?: string | number | null): string {
  if (rawId === undefined || rawId === null) return "";
  return String(rawId).trim().replace(/[^0-9]/g, "");
}

export function getVidBoltMovieUrl(tmdbId?: string | number | null): string {
  const id = cleanVidBoltId(tmdbId);
  if (!id) return "";
  return `${VIDBOLT_BASE}/embed/movie/${id}`;
}

export function getVidBoltTvUrl(
  tmdbId?: string | number | null,
  season: number = 1,
  episode: number = 1
): string {
  const id = cleanVidBoltId(tmdbId);
  if (!id) return "";
  const s = Math.max(1, Number(season) || 1);
  const e = Math.max(1, Number(episode) || 1);
  return `${VIDBOLT_BASE}/embed/tv/${id}/${s}/${e}`;
}

export function normalizeVidBoltUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    if (!/^(?:embed\.)?vidbolt\.(?:pro|xyz)$/i.test(parsed.hostname)) {
      return trimmed;
    }
    parsed.hostname = "vidbolt.pro";
    if (/^\/(movie|tv)\//i.test(parsed.pathname)) {
      parsed.pathname = `/embed${parsed.pathname}`;
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function withVidBoltAutoplay(
  rawUrl: string,
  options?: { audio?: string | null; startAt?: number | null }
): string {
  const clean = normalizeVidBoltUrl(rawUrl);
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has("autoPlay")) {
      parsed.searchParams.set("autoPlay", "true");
    }
    if (!parsed.searchParams.has("theme")) {
      parsed.searchParams.set("theme", "16a34a");
    }
    if (options?.audio && options.audio.trim()) {
      parsed.searchParams.set("audio", options.audio.trim().toLowerCase());
    }
    if (options?.startAt && options.startAt > 2) {
      parsed.searchParams.set("startAt", String(Math.floor(options.startAt)));
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
