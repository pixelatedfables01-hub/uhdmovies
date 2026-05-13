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
  const siteName = "CineStreamHD";
  const defaultDescription = "Watch Free Movies and TV Shows Online in HD quality without registration. Fast streaming, low ads, highly updated.";
  
  const currentUrl = url || (typeof window !== 'undefined' ? window.location.href : '');

  // Base details based on item
  const formattedTitle = item 
    ? (item.seoTitle || `Watch ${item.title} ${item.year ? `(${item.year})` : ''} Full ${item.type === 'MOVIE' ? 'Movie' : 'TV Show'} Online Free HD`) 
    : (title ? `${title} | ${siteName}` : `${siteName} - Watch Free Movies & TV Shows Online`);

  const formattedDescription = item
    ? (item.metaDescription || `100% Free! Watch ${item.title} ${item.year ? `(${item.year})` : ''} online in HD quality (1080p/720p). NO account required. ${item.description?.substring(0, 100) || defaultDescription}...`)
    : (description || defaultDescription);

  const defaultKeywords = ["watch movies online", "free movies", "HD movies", "stream tv shows", "watch online free"];
  const formattedKeywords = item 
    ? (item.keywords && item.keywords.length > 0 ? item.keywords : ["watch " + item.title + " free online", item.title + " " + (item.year || "") + " full movie HD", "free streaming no signup", "no registration required", item.title + " 1080p free", "watch without geoblocking", item.genre || ""].filter(Boolean))
    : (keywords || defaultKeywords);

  // Generate JSON-LD schema
  let schemaData = null;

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
      
      schemaData = {
        "@context": "https://schema.org",
        "@type": schemaType,
        "name": item.title,
        "image": item.imageUrl || item.bannerUrl,
        "description": formattedDescription,
        ...(item.year && { "datePublished": `${item.year}` }),
        "aggregateRating": item.rating ? {
          "@type": "AggregateRating",
          "ratingValue": item.rating,
          "bestRating": "10",
          "ratingCount": "100" 
        } : undefined,
        "contentRating": isMovie ? "PG-13" : "TV-14", // Fallback ratings
        // Mock some standard video objects structure for rich snippets
        "video": {
          "@type": "VideoObject",
          "name": item.title,
          "description": formattedDescription,
          "thumbnailUrl": item.imageUrl || item.bannerUrl,
          "uploadDate": item.year ? `${item.year}-01-01T00:00:00Z` : new Date().toISOString(),
          "duration": isMovie ? "PT1H52M" : undefined, // Sample fallback duration for movies
        }
      };
    }
  }

  return (
    <Helmet>
      {/* Primary Meta Tags */}
      <title>{formattedTitle}</title>
      <meta name="title" content={formattedTitle} />
      <meta name="description" content={formattedDescription} />
      <meta name="keywords" content={formattedKeywords.join(', ')} />
      {currentUrl && <link rel="canonical" href={currentUrl} />}

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={formattedTitle} />
      <meta property="og:description" content={formattedDescription} />
      {currentUrl && <meta property="og:url" content={currentUrl} />}
      {item && (item.imageUrl || item.bannerUrl) && (
        <meta property="og:image" content={item.imageUrl || item.bannerUrl} />
      )}

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:title" content={formattedTitle} />
      <meta property="twitter:description" content={formattedDescription} />
      {currentUrl && <meta property="twitter:url" content={currentUrl} />}
      {item && (item.bannerUrl || item.imageUrl) && (
        <meta property="twitter:image" content={item.bannerUrl || item.imageUrl} />
      )}

      {/* JSON-LD Schema */}
      {schemaData && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }} />
      )}
    </Helmet>
  );
}
