import type { Metadata } from "next";
import { WatchlistPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "My List",
  description: "Your saved movies and TV shows list on UHDMovies.",
  alternates: { canonical: "https://uhdmovie.site/my-list" },
};

export default function MyListPage() {
  return <WatchlistPageClient />;
}
