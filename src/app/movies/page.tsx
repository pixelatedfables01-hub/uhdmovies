import type { Metadata } from "next";
import { MoviesPageClient } from "@/components/RouteWrappers";
import { fetchCatalogInitialMedia } from "@/lib/server-media";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Best Free Movie Streaming Websites for HD Movies",
  description:
    "Looking for free movie streaming websites? MovieZen is your go-to among free online movie streaming sites to watch HD movies online for free in 1080p/720p with no sign-up.",
  keywords: [
    "free movie streaming websites",
    "free sites to watch movies",
    "free movies streaming",
    "watch movies online no sign up",
    "top free movie sites",
  ],
  alternates: { canonical: "https://moviezen.me/movies" },
};

export default async function MoviesPage() {
  const initialMedia = await fetchCatalogInitialMedia("MOVIE");
  return <MoviesPageClient initialMedia={initialMedia} />;
}
