import type { Metadata } from "next";
import DisclaimerView from "@/views/DisclaimerView";

export const metadata: Metadata = {
  title: "Disclaimer",
  description: "Disclaimer for UHDMovies",
  alternates: { canonical: "https://uhdmovie.site/disclaimer" },
};

export default function DisclaimerPage() {
  return <DisclaimerView />;
}
