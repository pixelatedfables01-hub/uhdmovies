export interface Episode {
  title: string;
  episodeNumber: number;
  releaseDate?: string;
  videoUrl?: string; // Player 1 / Main
  subtitleUrl?: string;
  subtitle_vtt?: string;
  players?: {
    player1?: string;
    player2?: string;
    player3?: string;
    player4?: string;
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
  title: string;
  year: string;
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
  };
  downloads?: {
    telegram?: string;
    direct?: string;
    torrent?: string;
  };
}

export interface MediaCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  backdropUrl?: string;
  posterUrl?: string;
  coverImage?: string;
  bannerImage?: string;
  status?: string;
  featured?: boolean;
  category?: string; // e.g. "Franchise", "Universe", "Director Spotlight", "Genre Essentials", "Binge-Worthy"
  itemIds?: string[]; // List of media IDs or titles
  mediaIds?: string[];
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

export type MovieCollection = MediaCollection;

