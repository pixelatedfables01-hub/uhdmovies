const VIDY_BASE_URL = 'https://vidy.st';
const DEFAULT_VIDY_COLOR = 'DC2626';

export function normalizeVidyEmbedInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^vidy\.st\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isVidyUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeVidyEmbedInput(url).toLowerCase();
  return (
    normalized.includes('vidy.st/') ||
    normalized.includes('://vidy.st') ||
    normalized.includes('.vidy.st/')
  );
}

export function buildVidyMovieUrl(
  tmdbId: string | number,
  options?: { autoplay?: boolean; color?: string }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const params = new URLSearchParams();
  params.set('color', (options?.color || DEFAULT_VIDY_COLOR).replace('#', ''));
  if (options?.autoplay) {
    params.set('autoplay', 'true');
  }

  return `${VIDY_BASE_URL}/movie/${cleanId}?${params.toString()}`;
}

export function buildVidyTvUrl(
  tmdbId: string | number,
  season = 1,
  episode = 1,
  options?: {
    autoplay?: boolean;
    color?: string;
    nextEpisode?: boolean;
    episodeSelector?: boolean;
    autoplayNextEpisode?: boolean;
  }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const params = new URLSearchParams();
  params.set('color', (options?.color || DEFAULT_VIDY_COLOR).replace('#', ''));
  params.set('nextEpisode', String(options?.nextEpisode ?? true));
  params.set('episodeSelector', String(options?.episodeSelector ?? true));
  params.set('autoplayNextEpisode', String(options?.autoplayNextEpisode ?? true));
  if (options?.autoplay) {
    params.set('autoplay', 'true');
  }

  return `${VIDY_BASE_URL}/tv/${cleanId}/${safeSeason}/${safeEpisode}?${params.toString()}`;
}

export function withVidyAutoplay(url: string): string {
  const clean = normalizeVidyEmbedInput(url);
  if (!clean || !isVidyUrl(clean)) return clean;

  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has('color')) {
      parsed.searchParams.set('color', DEFAULT_VIDY_COLOR);
    }
    if (!parsed.searchParams.has('autoplay')) {
      parsed.searchParams.set('autoplay', 'true');
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
