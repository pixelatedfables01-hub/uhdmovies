import type { Metadata } from "next";
import SeoLandingView from "@/views/SeoLandingView";

export const metadata: Metadata = {
  title: {
    absolute: "UHD Movies – Watch Dual Audio Movie & 4K HD Online Free",
  },
  description:
    "Watch UHD Movies in 4K & HD online. Your all movies hub for dual audio movie streams, South movie Hindi dubbed, Bollywood & Telugu OTT hits.",
  keywords: [
    "uhd movies",
    "dual audio movie",
    "uhd movies hd",
    "uhd movies bollywood",
    "uhd movies 4k",
    "movie watch online",
    "latest ott releases movies",
    "justwatch free movies online",
    "free full movies hindi",
    "dhurandhar movie watch online",
    "ibomma telugu movies",
    "all movies hub",
    "south movie hindi dubbed",
    "how to watch any movie for free",
    "what will people say movie watch online free",
  ],
  alternates: { canonical: "https://uhdmovie.site/" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://uhdmovie.site/",
    siteName: "UHDMovies",
    title: "UHD Movies – Watch Dual Audio Movie & 4K HD Online Free",
    description:
      "Watch UHD Movies in 4K & HD online. Your all movies hub for dual audio movie streams, South movie Hindi dubbed, Bollywood & Telugu OTT hits.",
    images: [
      {
        url: "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png",
        width: 1000,
        height: 1500,
        alt: "UHD Movies – Dual Audio Movie & 4K HD Streaming",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UHD Movies – Watch Dual Audio Movie & 4K HD Online Free",
    description:
      "Watch UHD Movies in 4K & HD online. Your all movies hub for dual audio movie streams, South movie Hindi dubbed, Bollywood & Telugu OTT hits.",
    images: [
      "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png",
    ],
  },
};

export default function LandingPage() {
  return <SeoLandingView />;
}
