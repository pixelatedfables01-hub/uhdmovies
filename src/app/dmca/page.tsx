import type { Metadata } from "next";
import DmcaView from "@/views/DmcaView";

export const metadata: Metadata = {
  title: "DMCA Policy",
  description: "DMCA Policy for UHDMovies",
  alternates: { canonical: "https://uhdmovie.site/dmca" },
};

export default function DmcaPage() {
  return <DmcaView />;
}
