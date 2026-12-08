export interface ChannelLogo {
  name: string;
  logoUrl: string;
  invert?: boolean;
}

export const channelsData: ChannelLogo[] = [
  { name: "Netflix", logoUrl: "/logos/netflix.png" },
  { name: "HBO Max", logoUrl: "/logos/hbo-max-white.png" },
  { name: "Disney+", logoUrl: "/logos/disney-plus.png", invert: true },
  { name: "Amazon Prime", logoUrl: "/logos/prime-video.png", invert: true },
  { name: "Hulu", logoUrl: "/logos/hulu.png" },
  { name: "Apple TV+", logoUrl: "/logos/apple-tv-plus.png", invert: true },
];


