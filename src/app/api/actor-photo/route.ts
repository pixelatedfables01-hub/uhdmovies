import { NextRequest, NextResponse } from "next/server";

const WIKIPEDIA_USER_AGENT = "UHDMovies/1.0 (https://uhdmovie.site)";
const ACTOR_DESC_REGEX =
  /\b(actor|actress|film|television|comedian|filmmaker|director|producer|singer|voice|entertainer|model|screenwriter|musician|stunt)\b/i;

const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_CACHE_ENTRIES = 500;
const actorPhotoCache = new Map<string, { imageUrl: string | null; expiresAt: number }>();
const creditsCache = new Map<string, { castMap: Map<string, string>; expiresAt: number }>();

function getCached(key: string): string | null | undefined {
  const entry = actorPhotoCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    actorPhotoCache.delete(key);
    return undefined;
  }
  return entry.imageUrl;
}

function setCached(key: string, imageUrl: string | null) {
  if (actorPhotoCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = actorPhotoCache.keys().next().value;
    if (firstKey) actorPhotoCache.delete(firstKey);
  }
  actorPhotoCache.set(key, {
    imageUrl,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function getTmdbAuthHeadersAndParam(): {
  headers?: HeadersInit;
  keyParam: string;
} | null {
  const rawKey = (process.env.TMDB_API_KEY || "").trim();
  if (!rawKey) return null;
  const isBearer = rawKey.startsWith("eyJ");
  return isBearer
    ? { headers: { Authorization: `Bearer ${rawKey}`, Accept: "application/json" }, keyParam: "" }
    : { headers: { Accept: "application/json" }, keyParam: `&api_key=${encodeURIComponent(rawKey)}` };
}

function buildTmdbProfileUrl(profilePath: string, size: "small" | "large"): string {
  const width = size === "large" ? "w342" : "w185";
  const cleanPath = profilePath.startsWith("/") ? profilePath : `/${profilePath}`;
  return `https://image.tmdb.org/t/p/${width}${cleanPath}`;
}

async function resolveFromTmdbCredits(
  actorName: string,
  tmdbId: string,
  mediaType: string,
  size: "small" | "large"
): Promise<string | null> {
  const auth = getTmdbAuthHeadersAndParam();
  if (!auth) return null;

  const cleanId = tmdbId.trim();
  if (!/^\d+$/.test(cleanId)) return null;

  const tmdbType = mediaType.toUpperCase() === "TV" ? "tv" : "movie";
  const creditsKey = `${tmdbType}:${cleanId}`;
  const cachedCredits = creditsCache.get(creditsKey);

  let castMap: Map<string, string> | null = null;
  if (cachedCredits && Date.now() <= cachedCredits.expiresAt) {
    castMap = cachedCredits.castMap;
  } else {
    try {
      const url = `https://api.themoviedb.org/3/${tmdbType}/${cleanId}/credits?language=en-US${auth.keyParam}`;
      const res = await fetch(url, { headers: auth.headers });
      if (res.ok) {
        const data = await res.json();
        castMap = new Map<string, string>();
        const list = Array.isArray(data?.cast) ? data.cast : [];
        for (const member of list) {
          if (member?.name && member?.profile_path) {
            castMap.set(String(member.name).trim().toLowerCase(), String(member.profile_path));
          }
          if (member?.original_name && member?.profile_path) {
            castMap.set(String(member.original_name).trim().toLowerCase(), String(member.profile_path));
          }
        }
        if (creditsCache.size >= 200) {
          const oldest = creditsCache.keys().next().value;
          if (oldest) creditsCache.delete(oldest);
        }
        creditsCache.set(creditsKey, {
          castMap,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
      }
    } catch {
      // Fall through to person search
    }
  }

  if (castMap) {
    const profilePath = castMap.get(actorName.trim().toLowerCase());
    if (profilePath) {
      return buildTmdbProfileUrl(profilePath, size);
    }
  }

  return null;
}

async function resolveFromTmdbPersonSearch(
  actorName: string,
  size: "small" | "large"
): Promise<string | null> {
  const auth = getTmdbAuthHeadersAndParam();
  if (!auth) return null;

  try {
    const url = `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(
      actorName
    )}&include_adult=false&language=en-US&page=1${auth.keyParam}`;
    const res = await fetch(url, { headers: auth.headers });
    if (!res.ok) return null;

    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const withPhoto = results.filter((p: any) => Boolean(p?.profile_path));
    if (withPhoto.length === 0) return null;

    const cleanTarget = actorName.trim().toLowerCase();
    const exactActing = withPhoto.find(
      (p: any) =>
        String(p?.name || "").trim().toLowerCase() === cleanTarget &&
        p?.known_for_department === "Acting"
    );
    const acting = withPhoto.find((p: any) => p?.known_for_department === "Acting");
    const chosen = exactActing || acting || withPhoto[0];

    return chosen?.profile_path ? buildTmdbProfileUrl(chosen.profile_path, size) : null;
  } catch {
    return null;
  }
}

function pickBestWikipediaPage(pagesObj: Record<string, any> | undefined): string | null {
  if (!pagesObj) return null;
  const pages = Object.values(pagesObj).filter(
    (p: any) => p && !("missing" in p) && p.thumbnail?.source
  );
  if (pages.length === 0) return null;

  const preferred = pages.find((p: any) => {
    const desc = Array.isArray(p?.terms?.description)
      ? p.terms.description.join(" ")
      : String(p?.terms?.description || "");
    return ACTOR_DESC_REGEX.test(desc);
  });

  return (preferred || pages[0])?.thumbnail?.source || null;
}

async function resolveFromWikipedia(rawName: string): Promise<string | null> {
  const name = rawName.trim();
  if (!name) return null;

  const titles = [name, `${name} (actor)`, `${name} (actress)`].join("|");
  const batchUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages|pageterms&redirects=1&titles=${encodeURIComponent(
    titles
  )}&format=json&pithumbsize=300`;

  try {
    const res = await fetch(batchUrl, {
      headers: { "User-Agent": WIKIPEDIA_USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      const matched = pickBestWikipediaPage(data?.query?.pages);
      if (matched) return matched;
    }
  } catch {
    // Continue to search fallback
  }

  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    `${name} actor`
  )}&gsrlimit=3&prop=pageimages|pageterms&pithumbsize=300&format=json`;

  try {
    const res = await fetch(searchUrl, {
      headers: { "User-Agent": WIKIPEDIA_USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      const matched = pickBestWikipediaPage(data?.query?.pages);
      if (matched) return matched;
    }
  } catch {
    // Ignore fallback error
  }

  return null;
}

export async function GET(request: NextRequest) {
  const rawName = request.nextUrl.searchParams.get("name") || "";
  const cleanName = rawName.trim().slice(0, 120);
  const tmdbId = (request.nextUrl.searchParams.get("tmdbId") || "").trim();
  const mediaType = (request.nextUrl.searchParams.get("type") || "MOVIE").trim();
  const size: "small" | "large" =
    request.nextUrl.searchParams.get("size") === "large" ? "large" : "small";

  if (!cleanName) {
    return NextResponse.json({ imageUrl: null }, { status: 400 });
  }

  const cacheKey = `${size}:${tmdbId ? `${mediaType}:${tmdbId}:` : ""}${cleanName.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached !== undefined) {
    return NextResponse.json(
      { imageUrl: cached },
      {
        headers: {
          "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        },
      }
    );
  }

  let imageUrl: string | null = null;

  // 1. Primary: TMDB credits (exact match for movie/TV cast) -> TMDB person search
  if (tmdbId) {
    imageUrl = await resolveFromTmdbCredits(cleanName, tmdbId, mediaType, size);
  }
  if (!imageUrl) {
    imageUrl = await resolveFromTmdbPersonSearch(cleanName, size);
  }

  // 2. Fallback: Wikipedia portrait lookup if TMDB_API_KEY is unset or photo unavailable
  if (!imageUrl) {
    imageUrl = await resolveFromWikipedia(cleanName);
  }

  setCached(cacheKey, imageUrl);

  return NextResponse.json(
    { imageUrl },
    {
      headers: {
        "Cache-Control": imageUrl
          ? "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400"
          : "public, max-age=3600, s-maxage=3600",
      },
    }
  );
}
