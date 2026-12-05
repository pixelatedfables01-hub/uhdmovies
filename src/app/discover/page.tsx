import type { Metadata } from "next";
import { DiscoverPageClient } from "@/components/RouteWrappers";
import { fetchCatalogInitialMedia } from "@/lib/server-media";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Discover Trending on Free Movie Streaming Websites",
  description:
    "Find the hottest trending movies and top-rated TV series on one of the top free movie streaming websites. Discover what to watch next on free sites to watch movies.",
  keywords: [
    "free movie streaming websites",
    "free sites to watch movies",
    "discover movies",
    "find tv shows",
    "trending movies",
    "movie recommendations",
  ],
  alternates: { canonical: "https://moviezen.me/discover" },
};

export default async function DiscoverPage() {
  const initialMedia = await fetchCatalogInitialMedia();
  return <DiscoverPageClient initialMedia={initialMedia} />;
}
