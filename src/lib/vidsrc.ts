const VIDSRC_BASE_URL = 'https://vidsrc.sh';

const VIDSRC_HOSTS = [
  'vidsrc.sh',
  'vidsrc.xyz',
  'vidsrc.me',
  'vidsrc.to',
  'vidsrc.in',
  'vidsrc.net',
  'vidsrc.pm',
  'vidsrc.cc',
  'vidsrc.pro',
  'vidsrc.icu',
  'vidsrc.stream',
  'vidsrc-embed.ru',
  'vsrc.su',
];

function cleanVidSrcId(id: string | number): string {
  const trimmed = String(id || '').trim();
  const imdbMatch = trimmed.match(/^tt\d+$/i);
  if (imdbMatch) return imdbMatch[0].toLowerCase();
  return trimmed.replace(/[^0-9]/g, '');
}

export function normalizeVidSrcInput(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const iframeMatch = trimmed.match(/<iframe[\s\S]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  let url = iframeMatch && iframeMatch[1] ? iframeMatch[1].trim() : trimmed;

  if (/^(?:vidsrc(?:\.[a-z]+|-embed\.ru)|vsrc\.su)\//i.test(url)) {
    url = `https://${url}`;
  } else if (/^\/\//.test(url)) {
    url = `https:${url}`;
  }

  return url;
}

export function isVidSrcUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = normalizeVidSrcInput(url).toLowerCase();
  return VIDSRC_HOSTS.some(
    (host) =>
      normalized.includes(`${host}/`) ||
      normalized.includes(`://${host}`) ||
      normalized.includes(`.${host}/`)
  );
}

export function buildVidSrcMovieUrl(
  id: string | number,
  options?: { autoplay?: boolean }
): string {
  const cleanId = cleanVidSrcId(id);
  if (!cleanId) return '';

  const base = `${VIDSRC_BASE_URL}/embed/movie/${cleanId}`;
  if (options?.autoplay) {
    return `${base}?autoplay=1`;
  }
  return base;
}

export function buildVidSrcTvUrl(
  id: string | number,
  season = 1,
  episode = 1,
  options?: { autoplay?: boolean }
): string {
  const cleanId = cleanVidSrcId(id);
  if (!cleanId) return '';

  const safeSeason = Math.max(1, Number(season) || 1);
  const safeEpisode = Math.max(1, Number(episode) || 1);

  const base = `${VIDSRC_BASE_URL}/embed/tv/${cleanId}/${safeSeason}/${safeEpisode}`;
  if (options?.autoplay) {
    return `${base}?autoplay=1`;
  }
  return base;
}

export function withVidSrcAutoplay(url: string): string {
  const clean = normalizeVidSrcInput(url);
  if (!clean || !isVidSrcUrl(clean)) return clean;

  try {
    const parsed = new URL(clean);
    if (!parsed.searchParams.has('autoplay') && !parsed.searchParams.has('autoPlay')) {
      parsed.searchParams.set('autoplay', '1');
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}
