import type { Metadata } from "next";
import { WatchlistPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "My Watchlist",
  description: "Your saved movies and TV shows watchlist on UHDMovies.",
  alternates: { canonical: "https://uhdmovie.site/watchlist" },
};

export default function WatchlistPage() {
  return <WatchlistPageClient />;
}
