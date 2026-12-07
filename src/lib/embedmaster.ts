const EMBEDMASTER_BASE_URL = 'https://embedmaster.link';
const DEFAULT_EMBEDMASTER_SKIN = 'onyx';

export function normalizeEmbedMasterInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[\s\S]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^embedmaster\.(link|com)\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isEmbedMasterUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeEmbedMasterInput(url).toLowerCase();
  return (
    normalized.includes('embedmaster.link/') ||
    normalized.includes('://embedmaster.link') ||
    normalized.includes('.embedmaster.link/') ||
    normalized.includes('embedmaster.com/') ||
    normalized.includes('://embedmaster.com') ||
    normalized.includes('.embedmaster.com/')
  );
}

export function buildEmbedMasterMovieUrl(
  tmdbId: string | number,
  options?: { autoplay?: boolean; skin?: string; welcomePage?: 'on' | 'off' }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const params = new URLSearchParams();
  params.set('skin', options?.skin || DEFAULT_EMBEDMASTER_SKIN);
  params.set('welcome_page', options?.welcomePage || 'off');
  params.set('autoplay', options?.autoplay ? 'on' : 'off');

  return `${EMBEDMASTER_BASE_URL}/movie/${cleanId}?${params.toString()}`;
}

export function buildEmbedMasterTvUrl(
  tmdbId: string | number,
  season = 1,
  episode = 1,
  options?: { autoplay?: boolean; skin?: string; welcomePage?: 'on' | 'off' }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const params = new URLSearchParams();
  params.set('skin', options?.skin || DEFAULT_EMBEDMASTER_SKIN);
  params.set('welcome_page', options?.welcomePage || 'off');
  params.set('autoplay', options?.autoplay ? 'on' : 'off');

  return `${EMBEDMASTER_BASE_URL}/tv/${cleanId}/${safeSeason}/${safeEpisode}?${params.toString()}`;
}

export function withEmbedMasterAutoplay(url: string): string {
  const clean = normalizeEmbedMasterInput(url);
  if (!clean || !isEmbedMasterUrl(clean)) return clean;

  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has('skin')) {
      parsed.searchParams.set('skin', DEFAULT_EMBEDMASTER_SKIN);
    }
    if (!parsed.searchParams.has('welcome_page')) {
      parsed.searchParams.set('welcome_page', 'off');
    }
    parsed.searchParams.set('autoplay', 'on');
    return parsed.toString();
  } catch {
    return clean;
  }
}
