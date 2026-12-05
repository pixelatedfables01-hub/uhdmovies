import type { Metadata } from "next";
import { WatchlistPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "My List",
  description: "Your saved movies and TV shows list on MovieZen.",
  alternates: { canonical: "https://moviezen.me/my-list" },
};

export default function MyListPage() {
  return <WatchlistPageClient />;
}
