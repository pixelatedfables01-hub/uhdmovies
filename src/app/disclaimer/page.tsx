import type { Metadata } from "next";
import DisclaimerView from "@/views/DisclaimerView";

export const metadata: Metadata = {
  title: "Disclaimer",
  description: "Disclaimer for MovieZen",
  alternates: { canonical: "https://moviezen.me/disclaimer" },
};

export default function DisclaimerPage() {
  return <DisclaimerView />;
}
