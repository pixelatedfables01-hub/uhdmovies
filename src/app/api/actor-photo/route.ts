import { NextRequest, NextResponse } from "next/server";

const WIKIPEDIA_USER_AGENT = "MovieZen/1.0 (https://moviezen.me)";
const ACTOR_DESC_REGEX =
  /\b(actor|actress|film|television|comedian|filmmaker|director|producer|singer|voice|entertainer|model|screenwriter|musician|stunt)\b/i;

const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_CACHE_ENTRIES = 500;
const actorPhotoCache = new Map<string, { imageUrl: string | null; expiresAt: number }>();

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

async function resolveActorPhotoUrl(rawName: string): Promise<string | null> {
  const name = rawName.trim();
  if (!name) return null;

  // 1. Batched exact + disambiguated lookup (avoids hitting wrong people like historians/DJs)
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

  // 2. Fallback Wikipedia search for accented/partial/alternate spellings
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

  if (!cleanName) {
    return NextResponse.json({ imageUrl: null }, { status: 400 });
  }

  const cacheKey = cleanName.toLowerCase();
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

  const imageUrl = await resolveActorPhotoUrl(cleanName);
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
