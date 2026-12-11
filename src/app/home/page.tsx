import { Suspense } from "react";
import type { Metadata } from "next";
import { HomePageClient } from "@/components/HomePageClient";
import { HomeSkeleton } from "@/components/Skeletons";
import { fetchHomeSectionsMedia } from "@/lib/server-media";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Trending Dual Audio Movies & Popular TV Shows",
  description:
    "Search the UHDMovies streaming directory to explore trending releases, popular TV shows, and top-rated Dual Audio & 4K UHD films.",
  keywords: [
    "UHDMovies directory",
    "search dual audio movies",
    "popular TV shows HD",
    "top rated 4K movies",
    "Hindi Tamil Telugu Kannada Malayalam English streaming",
  ],
  alternates: { canonical: "https://uhdmovie.site/home" },
};

async function HomeContent() {
  const initialMedia = await fetchHomeSectionsMedia();
  return <HomePageClient initialMedia={initialMedia} />;
}

export default function HomeDirectoryPage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
