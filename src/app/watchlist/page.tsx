import type { Metadata } from "next";
import { WatchlistPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "My Watchlist",
  description: "Your saved movies and TV shows watchlist on MovieZen.",
  alternates: { canonical: "https://moviezen.me/watchlist" },
};

export default function WatchlistPage() {
  return <WatchlistPageClient />;
}
