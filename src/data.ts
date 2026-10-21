export interface ChannelLogo {
  name: string;
  logoUrl: string;
  invert?: boolean;
}

export const channelsData: ChannelLogo[] = [
  { name: "Netflix", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/0/08/Netflix_2015_logo.svg" },
  { name: "HBO Max", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/1/17/HBO_Max_Logo.svg" },
  { name: "Disney+", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/3/3e/Disney%2B_logo.svg" },
  { name: "Amazon Prime", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/f/f1/Prime_Video.png" },
  { name: "Hulu", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/e/e4/Hulu_Logo.svg" },
  { name: "Apple TV+", logoUrl: "https://upload.wikimedia.org/wikipedia/commons/2/28/Apple_TV_Plus_Logo.svg", invert: true },
];

