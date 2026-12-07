export interface Episode {
  title: string;
  episodeNumber: number;
  releaseDate?: string;
  overview?: string;
  stillUrl?: string;
  duration?: string;
  videoUrl?: string; // Player 1 / Main
  subtitleUrl?: string;
  subtitle_vtt?: string;
  players?: {
    player1?: string;
    player2?: string;
    player3?: string;
    player4?: string;
    vidy?: string;
    vidfast?: string;
    embedmaster?: string;
    vidsrc?: string;
    vidaeasy?: string;
    vidnest?: string;
  };
  downloads?: {
    telegram?: string;
    direct?: string;
    torrent?: string;
  };
}

export interface Season {
  seasonNumber: number;
  episodes: Episode[];
}

export interface MediaItem {
  id: string;
  slug?: string;
  tmdbId?: string;
  title: string;
  year: string;
  releaseDate?: string;
  duration?: string;
  rating: string;
  quality: string;
  type: "MOVIE" | "TV";
  imageUrl: string;
  bannerUrl?: string;
  heroUrl?: string;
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
  createdAt?: any;
  seoTitle?: string;
  metaDescription?: string;
  keywords?: string[];
  canonicalUrl?: string;
  robots?: string;
  articleBody?: string;
  schemaMarkup?: string;
  trailerUrl?: string;
  language?: string;
  players?: {
    player1?: string;
    player2?: string;
    player3?: string;
    player4?: string;
    vidy?: string;
    vidfast?: string;
    embedmaster?: string;
    vidsrc?: string;
    vidaeasy?: string;
    vidnest?: string;
  };
  downloads?: {
    telegram?: string;
    direct?: string;
    torrent?: string;
  };
  _isSummary?: boolean;
}

export interface MediaCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  backdropUrl?: string;
  posterUrl?: string;
  featured?: boolean;
  category?: string; // e.g. "Franchise", "Universe", "Director Spotlight", "Genre Essentials", "Binge-Worthy"
  itemIds: string[]; // List of media IDs or titles
  createdAt?: any;
  updatedAt?: any;
}

export interface MovieCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage?: string;
  bannerImage?: string;
  backdropUrl?: string;
  posterUrl?: string;
  featured?: boolean;
  status?: "Published" | "Draft";
  category?: string;
  mediaIds?: string[];
  itemIds?: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  coverImage?: string;
  createdAt?: any;
  updatedAt?: any;
}

export type ViewState =
  | "home"
  | "discover"
  | "movies"
  | "tv-series"
  | "watch"
  | "admin"
  | "collections"
  | "watchlist";
