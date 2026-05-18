export interface Episode {
  title: string;
  episodeNumber: number;
  releaseDate?: string;
  videoUrl?: string;
  subtitleUrl?: string;
  subtitle_vtt?: string;
}

export interface Season {
  seasonNumber: number;
  episodes: Episode[];
}

export interface MediaItem {
  id: string;
  slug?: string;
  title: string;
  year: string;
  duration?: string;
  rating: string;
  quality: string;
  type: "MOVIE" | "TV";
  imageUrl: string;
  bannerUrl?: string;
  genre?: string;
  genres?: string[];
  country?: string;
  network?: string;
  description?: string;
  cast?: string[];
  seasons?: Season[];
  videoUrl?: string;
  subtitleUrl?: string;
  subtitle_vtt?: string;
  featured?: boolean;
  trending?: boolean;
  isUpcoming?: boolean;
  status?: "Published" | "Draft";
  slug?: string;
  createdAt?: any;
  seoTitle?: string;
  metaDescription?: string;
  keywords?: string[];
  articleBody?: string;
  schemaMarkup?: string;
  trailerUrl?: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content: string; // Markdown content
  excerpt?: string;
  imageUrl?: string;
  author: string;
  createdAt?: any;
  seoTitle?: string;
  metaDescription?: string;
  keywords?: string[];
  status: "Published" | "Draft";
  relatedMediaIds?: string[];
}

export type ViewState =
  | "home"
  | "discover"
  | "movies"
  | "tv-series"
  | "channels"
  | "watch"
  | "admin"
  | "blog";
