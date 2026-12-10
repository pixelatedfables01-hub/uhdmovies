import type { Metadata } from "next";
import { fetchMediaItemForSEO, fetchCollectionForSEO } from "./server-media";
import { getMediaPath } from "./media-url";

const DEFAULT_OG_IMAGE =
  "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png";
const SITE_ORIGIN = "https://uhdmovie.site";

function formatDurationISO(durationStr?: string): string | undefined {
  if (!durationStr) return undefined;
  let hours = 0;
  let minutes = 0;
  const hMatch = durationStr.match(/(\d+)\s*h/i);
  const mMatch = durationStr.match(/(\d+)\s*m/i);
  if (hMatch) hours = parseInt(hMatch[1], 10);
  if (mMatch) minutes = parseInt(mMatch[1], 10);
  if (!hMatch && !mMatch) {
    const justNumbers = durationStr.replace(/\D/g, "");
    if (justNumbers.length > 0) minutes = parseInt(justNumbers, 10);
  }
  return `PT${hours}H${minutes}M`;
}

export async function buildWatchMetadata(
  idOrSlug: string,
  expectedType?: "MOVIE" | "TV"
): Promise<Metadata> {
  const item = await fetchMediaItemForSEO(idOrSlug, expectedType);
  if (!item) {
    return {
      title: "Watch Online Free HD",
      description:
        "Stream free HD movies and TV shows on UHDMovies without any registration.",
      robots: {
        index: false,
        follow: true,
        googleBot: {
          index: false,
          follow: true,
        },
      },
    };
  }

  const title =
    item.seoTitle ||
    `Watch ${item.title} ${item.year ? `(${item.year})` : ""} Online Free | Full ${item.type === "MOVIE" ? "Movie" : "TV Show"} HD - UHDMovies`;
  const description =
    item.metaDescription ||
    `100% Free! Watch ${item.title} ${item.year ? `(${item.year})` : ""} online in 1080p or 720p HD. NO account required. ${item.description?.substring(0, 100) || ""}...`;
  const image = item.bannerUrl || item.imageUrl || DEFAULT_OG_IMAGE;
  const canonicalUrl = `${SITE_ORIGIN}${getMediaPath(item)}`;

  return {
    title,
    description,
    keywords: Array.isArray(item.keywords) ? item.keywords : undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    },
    openGraph: {
      type: "video.movie",
      url: canonicalUrl,
      title,
      description,
      siteName: "UHDMovies",
      images: [{ url: image, width: 1000, height: 1500 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    other: {
      "pinterest-rich-pin": "true",
    },
  };
}

export function buildWatchJsonLd(item: any) {
  if (!item) return { primarySchema: null, breadcrumbSchema: null };

  const canonicalUrl = `${SITE_ORIGIN}${getMediaPath(item)}`;
  const image = item.bannerUrl || item.imageUrl || DEFAULT_OG_IMAGE;
  const desc =
    item.metaDescription ||
    `100% Free! Watch ${item.title} ${item.year ? `(${item.year})` : ""} online in 1080p or 720p HD. NO account required. ${item.description?.substring(0, 100) || ""}...`;

  let primarySchema: any = null;
  if (item.schemaMarkup) {
    try {
      primarySchema =
        typeof item.schemaMarkup === "string"
          ? JSON.parse(item.schemaMarkup)
          : item.schemaMarkup;
    } catch {
      primarySchema = null;
    }
  }

  if (!primarySchema) {
    const isMovie = item.type === "MOVIE";
    const parsedDuration =
      formatDurationISO(item.duration) || (isMovie ? "PT1H30M" : undefined);

    primarySchema = {
      "@context": "https://schema.org",
      "@type": isMovie ? "Movie" : "TVSeries",
      name: item.title,
      image,
      description: desc,
      datePublished: item.year ? `${item.year}-01-01` : undefined,
      aggregateRating: item.rating
        ? {
            "@type": "AggregateRating",
            ratingValue: item.rating,
            bestRating: "10",
            ratingCount: "100",
          }
        : undefined,
      director: item.cast ? { "@type": "Person", name: item.cast[0] } : undefined,
      actor: item.cast?.map((a: string) => ({ "@type": "Person", name: a })),
      contentRating: isMovie ? "PG-13" : "TV-14",
      video: {
        "@type": "VideoObject",
        name: item.title,
        description: desc,
        thumbnailUrl: image || "https://uhdmovie.site/apple-touch-icon.png",
        uploadDate: item.year
          ? `${item.year}-01-01T00:00:00Z`
          : new Date().toISOString(),
        embedUrl: canonicalUrl,
        ...(item.videoUrl ? { contentUrl: item.videoUrl } : {}),
        duration: parsedDuration || "PT1H30M",
      },
    };
  }

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN },
      {
        "@type": "ListItem",
        position: 2,
        name: item.type === "MOVIE" ? "Movies" : "TV Shows",
        item: `${SITE_ORIGIN}/${item.type === "MOVIE" ? "movies" : "tv-series"}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: item.title,
        item: canonicalUrl,
      },
    ],
  };

  return { primarySchema, breadcrumbSchema };
}

export async function buildCollectionMetadata(slug: string): Promise<Metadata> {
  const colItem = await fetchCollectionForSEO(slug);
  if (!colItem) {
    return {
      title: "Movie Collection",
      description: "Explore curated movie & TV show collections in HD on UHDMovies.",
    };
  }

  const canonicalUrl = `${SITE_ORIGIN}/collections/${colItem.slug || slug}`;
  const title = `${colItem.title} - Complete Movie Collection | UHDMovies`;
  const description =
    colItem.description || `Explore ${colItem.title} in HD on UHDMovies.`;
  const image = colItem.backdropUrl || colItem.posterUrl || DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "video.other",
      url: canonicalUrl,
      title,
      description,
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
