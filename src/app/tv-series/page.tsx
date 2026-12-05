import type { Metadata } from "next";
import { TvSeriesPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "Top Free Online Movie Streaming Sites for TV Series",
  description:
    "Discover one of the top free online movie streaming sites. Watch full episodes of your favorite TV shows online for free in HD on free sites to watch movies.",
  keywords: [
    "free movie streaming websites",
    "free online movie streaming sites",
    "watch tv series free",
    "free tv streaming",
    "watch full episodes online",
    "watch tv shows online",
    "free tv series",
    "stream tv shows free",
  ],
  alternates: { canonical: "https://moviezen.me/tv-series" },
};

export default function TvSeriesPage() {
  return <TvSeriesPageClient />;
}
