const VIDFAST_BASE_URL = 'https://vidfast.pro';
const DEFAULT_VIDFAST_THEME = 'DC2626';

export function normalizeVidFastEmbedInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^vidfast\.(pro|in|to|net|me)\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isVidFastUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeVidFastEmbedInput(url).toLowerCase();
  return (
    normalized.includes('vidfast.pro/') ||
    normalized.includes('://vidfast.pro') ||
    normalized.includes('.vidfast.pro/') ||
    normalized.includes('vidfast.in/') ||
    normalized.includes('://vidfast.in') ||
    normalized.includes('vidfast.to/') ||
    normalized.includes('://vidfast.to') ||
    normalized.includes('vidfast.net/') ||
    normalized.includes('://vidfast.net') ||
    normalized.includes('vidfast.me/') ||
    normalized.includes('://vidfast.me')
  );
}

export function buildVidFastMovieUrl(
  tmdbId: string | number,
  options?: { autoplay?: boolean; theme?: string }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const params = new URLSearchParams();
  params.set('theme', (options?.theme || DEFAULT_VIDFAST_THEME).replace('#', ''));
  if (options?.autoplay) {
    params.set('autoPlay', 'true');
  }

  return `${VIDFAST_BASE_URL}/movie/${cleanId}?${params.toString()}`;
}

export function buildVidFastTvUrl(
  tmdbId: string | number,
  season = 1,
  episode = 1,
  options?: {
    autoplay?: boolean;
    theme?: string;
    nextButton?: boolean;
    autoNext?: boolean;
  }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const params = new URLSearchParams();
  params.set('theme', (options?.theme || DEFAULT_VIDFAST_THEME).replace('#', ''));
  params.set('nextButton', String(options?.nextButton ?? true));
  params.set('autoNext', String(options?.autoNext ?? true));
  if (options?.autoplay) {
    params.set('autoPlay', 'true');
  }

  return `${VIDFAST_BASE_URL}/tv/${cleanId}/${safeSeason}/${safeEpisode}?${params.toString()}`;
}

export function withVidFastAutoplay(url: string): string {
  const clean = normalizeVidFastEmbedInput(url);
  if (!clean || !isVidFastUrl(clean)) return clean;

  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has('theme')) {
      parsed.searchParams.set('theme', DEFAULT_VIDFAST_THEME);
    }
    if (!parsed.searchParams.has('autoPlay')) {
      parsed.searchParams.set('autoPlay', 'true');
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
