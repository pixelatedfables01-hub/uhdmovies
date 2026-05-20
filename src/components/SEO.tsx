import { Helmet } from 'react-helmet-async';
import { MediaItem } from '../types';

interface SEOProps {
  title?: string;
  description?: string;
  type?: 'website' | 'video.movie' | 'video.tv_show';
  item?: MediaItem;
  url?: string;
  keywords?: string[];
}

export default function SEO({ title, description, type = 'website', item, url, keywords }: SEOProps) {
  const siteName = "MovieZen";
  const defaultDescription = "MovieZen is one of the best free movie streaming websites. Discover free online movie streaming sites in HD without registration. Fast, secure, and updated daily.";
  
  const rawUrl = url || (typeof window !== 'undefined' ? window.location.href : '');
  let currentUrl = rawUrl;
  if (rawUrl) {
    try {
      // Clean up URL to remove query parameters and hashes for canonical tag
      const urlObj = new URL(rawUrl);
      let pathname = urlObj.pathname;
      
      // Enforce slug-based canonical for media items
      if (item && item.type) {
        const typePath = item.type === 'MOVIE' ? 'movie' : 'tv';
        const definitivePath = `/${typePath}/${item.slug || item.id}`;
        if (pathname.startsWith(`/${typePath}/`)) {
          pathname = definitivePath;
        }
      }
      
      currentUrl = `${urlObj.origin}${pathname}`;
      // Force canonical domain if needed, but origins handles http->https often
      // If we want to strictly enforce the production domain:
      if (currentUrl.includes('moviezen.onrender.com') || currentUrl.includes('moviezen.netlify.app')) {
        currentUrl = currentUrl.replace(/https?:\/\/[^\/]+/, 'https://moviezen.me');
      }
    } catch (e) {
      currentUrl = rawUrl.split('?')[0].split('#')[0];
    }
  }

  // Base details based on item
  const formattedTitle = item 
    ? (item.seoTitle || `Watch ${item.title} ${item.year ? `(${item.year})` : ''} Online Free | Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Show'} HD - ${siteName}`) 
    : (title ? `${title} | ${siteName}` : `${siteName} - Watch Free Movies & TV Shows Online`);

  const formattedDescription = item
    ? (item.metaDescription || `100% Free! Watch ${item.title} ${item.year ? `(${item.year})` : ''} online in HD quality (1080p/720p). NO account required. ${item.description?.substring(0, 100) || defaultDescription}...`)
    : (description || defaultDescription);

  const defaultKeywords = [
    "free movie streaming websites", 
    "free online movie streaming sites", 
    "free sites to watch movies",
    "watch movies online", 
    "free movies", 
    "HD movies", 
    "stream tv shows", 
    "watch online free"
  ];
  const formattedKeywords = item 
    ? (item.keywords && item.keywords.length > 0 ? item.keywords : ["watch " + item.title + " free online", item.title + " " + (item.year || "") + " full movie HD", "free streaming no signup", "no registration required", item.title + " 1080p free", "watch without geoblocking", (item.genres && item.genres.length > 0 ? item.genres[0] : item.genre) || ""].filter(Boolean))
    : (keywords || defaultKeywords);

  // Helper to convert duration string (e.g. "2h 30m" or "120m") to ISO 8601 duration
  const formatDuration = (durationStr?: string) => {
    if (!durationStr) return undefined;
    let hours = 0;
    let minutes = 0;
    
    const hMatch = durationStr.match(/(\d+)\s*h/i);
    const mMatch = durationStr.match(/(\d+)\s*m/i);
    
    if (hMatch) hours = parseInt(hMatch[1], 10);
    if (mMatch) minutes = parseInt(mMatch[1], 10);
    
    if (!hMatch && !mMatch) {
        const justNumbers = durationStr.replace(/\D/g, '');
        if (justNumbers.length > 0) {
            minutes = parseInt(justNumbers, 10);
        }
    }
    return `PT${hours}H${minutes}M`;
  };

  // Generate JSON-LD schema
  let schemaData = null;

  // Global Website Schema for correct Google Site Name parsing
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "MovieZen",
    "alternateName": ["Movie Zen", "MovieZen Stream"],
    "url": "https://moviezen.me/",
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": "https://moviezen.me/discover?q={search_term_string}"
      },
      "query-input": "required name=search_term_string"
    }
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "MovieZen",
    "url": "https://moviezen.me/",
    "logo": "https://moviezen.me/logo.png"
  };

  if (item) {
    if (item.schemaMarkup) {
      try {
        schemaData = typeof item.schemaMarkup === 'string' ? JSON.parse(item.schemaMarkup) : item.schemaMarkup;
      } catch (err) {
        console.error("Failed to parse schemaMarkup", err);
      }
    }

    if (!schemaData) {
      const isMovie = item.type === 'MOVIE';
      const schemaType = isMovie ? 'Movie' : 'TVSeries';
      const parsedDuration = formatDuration(item.duration) || (isMovie ? "PT1H30M" : undefined);
      const primaryGenre = item.genres && item.genres.length > 0 ? item.genres[0] : item.genre;
      const allGenres = item.genres && item.genres.length > 0 ? item.genres : (item.genre ? [item.genre] : undefined);
      
      schemaData = {
        "@context": "https://schema.org",
        "@type": schemaType,
        "name": item.title,
        "image": item.imageUrl || item.bannerUrl,
        "description": formattedDescription,
        ...(item.year && { "datePublished": `${item.year}-01-01` }),
        ...(allGenres && { "genre": allGenres }),
        ...(item.cast && item.cast.length > 0 && {
          "actor": item.cast.map(c => ({
            "@type": "Person",
            "name": c
          }))
        }),
        "aggregateRating": item.rating ? {
          "@type": "AggregateRating",
          "ratingValue": item.rating,
          "bestRating": "10",
          "ratingCount": "100" 
        } : undefined,
        "contentRating": isMovie ? "PG-13" : "TV-14", // Fallback ratings
        // Video objects structure for rich snippets
        "video": {
          "@type": "VideoObject",
          "name": item.title,
          "description": formattedDescription,
          "thumbnailUrl": [item.bannerUrl, item.heroUrl, item.imageUrl].filter(Boolean),
          "uploadDate": item.year ? `${item.year}-01-01T00:00:00Z` : new Date().toISOString(),
          "embedUrl": currentUrl,
          ...(item.videoUrl && { "contentUrl": item.videoUrl }),
          "duration": parsedDuration
        }
      };
    }
  }

  // Prepare Breadcrumbs Schema
  let breadcrumbSchema = null;
  if (item && currentUrl) {
    breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": currentUrl.split('/').slice(0, 3).join('/') // Extracts origin like https://moviezen.me
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": item.type === 'MOVIE' ? 'Movies' : 'TV Shows',
          "item": `${currentUrl.split('/').slice(0, 3).join('/')}/${item.type === 'MOVIE' ? 'movies' : 'tv-series'}`
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": item.title,
          "item": currentUrl
        }
      ]
    };
  }

  return (
    <Helmet>
      {/* Primary Meta Tags */}
      <title>{formattedTitle}</title>
      <meta name="title" content={formattedTitle} />
      <meta name="description" content={formattedDescription} />
      <meta name="keywords" content={formattedKeywords.join(', ')} />
      <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
      {currentUrl && <link rel="canonical" href={currentUrl} />}

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={formattedTitle} />
      <meta property="og:description" content={formattedDescription} />
      <meta property="og:site_name" content={siteName} />
      {currentUrl && <meta property="og:url" content={currentUrl} />}
      {item && (item.imageUrl || item.bannerUrl) && (
        <meta property="og:image" content={item.bannerUrl || item.imageUrl} />
      )}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={formattedTitle} />
      <meta name="twitter:description" content={formattedDescription} />
      {currentUrl && <meta name="twitter:url" content={currentUrl} />}
      {item && (item.bannerUrl || item.imageUrl) && (
        <meta name="twitter:image" content={item.bannerUrl || item.imageUrl} />
      )}

      {/* JSON-LD Schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
      {schemaData && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }} />
      )}
      {breadcrumbSchema && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      )}
    </Helmet>
  );
}
