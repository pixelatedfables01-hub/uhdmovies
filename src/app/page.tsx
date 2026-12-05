import type { Metadata } from "next";
import { HomePageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "Watch Free Movies Online HD | Moviezen Streaming TV Shows",
  description:
    "Stream free HD movies and TV shows on Moviezen. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.",
  keywords: [
    "free movie streaming websites",
    "free online movie streaming sites",
    "free sites to watch movies",
    "watch movies online",
    "free movies",
    "streaming",
  ],
  alternates: { canonical: "https://moviezen.me/" },
};

export default function HomePage() {
  return <HomePageClient />;
}
