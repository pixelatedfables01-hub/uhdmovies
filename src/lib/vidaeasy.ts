const VIDAEASY_BASE_URL = 'https://videasy.xyz';

const VIDAEASY_HOSTS = [
  'videasy.xyz',
  'videasy.net',
  'player.videasy.net',
];

export function normalizeVidaeasyInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[\s\S]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^(?:player\.)?videasy\.(?:xyz|net)\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isVidaeasyUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeVidaeasyInput(url).toLowerCase();
  return VIDAEASY_HOSTS.some(
    (host) =>
      normalized.includes(`${host}/`) ||
      normalized.includes(`://${host}`) ||
      normalized.includes(`.${host}/`)
  );
}

export function buildVidaeasyMovieUrl(
  tmdbId: string | number,
  options?: { autoplay?: boolean }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const base = `${VIDAEASY_BASE_URL}/embed/movie/${cleanId}`;
  if (options?.autoplay) {
    return `${base}?autoplay=true`;
  }
  return base;
}

export function buildVidaeasyTvUrl(
  tmdbId: string | number,
  season = 1,
  episode = 1,
  options?: { autoplay?: boolean }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const base = `${VIDAEASY_BASE_URL}/embed/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  if (options?.autoplay) {
    return `${base}?autoplay=true`;
  }
  return base;
}

export function withVidaeasyAutoplay(url: string): string {
  const clean = normalizeVidaeasyInput(url);
  if (!clean || !isVidaeasyUrl(clean)) return clean;

  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has('autoplay') && !parsed.searchParams.has('autoPlay')) {
      parsed.searchParams.set('autoplay', 'true');
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
