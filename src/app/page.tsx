import { Suspense } from "react";
import type { Metadata } from "next";
import { HomePageClient } from "@/components/HomePageClient";
import { HomeSkeleton } from "@/components/Skeletons";
import { fetchHomeTrendingMedia } from "@/lib/server-media";

export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: "UHD Movies – Watch Movies & TV Shows in Dual Audio",
  },
  description:
    "Explore UHD Movies and TV Shows with Hindi, Tamil, Telugu, Kannada, Malayalam and English audio options. Discover multi-audio entertainment in stunning 4K quality.",
  keywords: [
    "UHD Movies",
    "dual audio movies",
    "multi audio movies",
    "Hindi dubbed movies",
    "Tamil Telugu Kannada Malayalam movies",
    "4K movies and TV shows",
  ],
  alternates: { canonical: "https://uhdmovie.site/" },
};

async function HomeContent() {
  const initialMedia = await fetchHomeTrendingMedia();
  return <HomePageClient initialMedia={initialMedia} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
