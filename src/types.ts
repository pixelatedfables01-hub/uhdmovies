export interface Episode {
  title: string;
  episodeNumber: number;
  releaseDate?: string;
  videoUrl?: string;
  subtitleUrl?: string;
}

export interface Season {
  seasonNumber: number;
  episodes: Episode[];
}

export interface MediaItem {
  id: string;
  title: string;
  year: string;
  duration?: string;
  rating: string;
  quality: string;
  type: "MOVIE" | "TV";
  imageUrl: string;
  bannerUrl?: string;
  genre?: string;
  country?: string;
  network?: string;
  description?: string;
  cast?: string[];
  seasons?: Season[];
  videoUrl?: string;
  subtitleUrl?: string;
  featured?: boolean;
  trending?: boolean;
  status?: "Published" | "Draft";
  createdAt?: any;
}

export type ViewState =
  | "home"
  | "discover"
  | "movies"
  | "tv-series"
  | "channels"
  | "watch"
  | "admin"
  | "membership";
