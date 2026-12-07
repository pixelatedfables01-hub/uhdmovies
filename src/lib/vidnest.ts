const VIDNEST_BASE_URL = 'https://vidnest.fun';

const VIDNEST_HOSTS = [
  'vidnest.fun',
];

export function normalizeVidNestInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[\s\S]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^(?:[a-z0-9-]+\.)?vidnest\.fun\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isVidNestUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeVidNestInput(url).toLowerCase();
  return VIDNEST_HOSTS.some(
    (host) =>
      normalized.includes(`${host}/`) ||
      normalized.includes(`://${host}`) ||
      normalized.includes(`.${host}/`)
  );
}

export function buildVidNestMovieUrl(
  tmdbId: string | number,
  options?: { autoplay?: boolean }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const base = `${VIDNEST_BASE_URL}/movie/${cleanId}`;
  if (options?.autoplay) {
    return `${base}?autoplay=true`;
  }
  return base;
}

export function buildVidNestTvUrl(
  tmdbId: string | number,
  season = 1,
  episode = 1,
  options?: { autoplay?: boolean }
): string {
  const cleanId = String(tmdbId || '').trim().replace(/[^0-9]/g, '');
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const base = `${VIDNEST_BASE_URL}/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  if (options?.autoplay) {
    return `${base}?autoplay=true`;
  }
  return base;
}

export function withVidNestAutoplay(url: string): string {
  const clean = normalizeVidNestInput(url);
  if (!clean || !isVidNestUrl(clean)) return clean;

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
