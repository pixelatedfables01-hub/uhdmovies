import { Suspense } from "react";
import type { Metadata } from "next";
import { HomePageClient } from "@/components/HomePageClient";
import { HomeSkeleton } from "@/components/Skeletons";
import { fetchHomeTrendingMedia } from "@/lib/server-media";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Browse UHD Movies & Dual Audio TV Shows",
  description:
    "Browse trending UHD Movies and Dual Audio TV Shows online with Hindi, Tamil, Telugu, Kannada, Malayalam and English audio options.",
  keywords: [
    "UHD Movies",
    "dual audio movies",
    "multi audio movies",
    "Hindi dubbed movies",
    "Tamil Telugu Kannada Malayalam movies",
    "4K movies and TV shows",
  ],
  alternates: { canonical: "https://uhdmovie.site/home" },
};

async function HomeContent() {
  const initialMedia = await fetchHomeTrendingMedia();
  return <HomePageClient initialMedia={initialMedia} />;
}

export default function HomeDirectoryPage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
