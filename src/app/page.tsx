import type { Metadata } from "next";
import SeoLandingView from "@/views/SeoLandingView";

export const metadata: Metadata = {
  title: {
    absolute: "UHD Movies – Watch UHD & Dual Audio Movies & TV Shows Online Free",
  },
  description:
    "Watch UHD Movies Online, including Dual Audio Movies and TV Shows with Hindi, Tamil, Telugu, Kannada, Malayalam and English audio options.",
  keywords: [
    "UHD Movies",
    "UHDMovies",
    "watch movies online free",
    "dual audio movies",
    "multi audio movies",
    "Hindi dubbed movies",
    "Tamil Telugu Kannada Malayalam movies",
    "4K movies and TV shows",
  ],
  alternates: { canonical: "https://uhdmovie.site/" },
};

export default function LandingPage() {
  return <SeoLandingView />;
}
