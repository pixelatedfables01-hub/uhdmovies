import type { Metadata } from "next";
import DmcaView from "@/views/DmcaView";

export const metadata: Metadata = {
  title: "DMCA Policy",
  description: "DMCA Policy for MovieZen",
  alternates: { canonical: "https://moviezen.me/dmca" },
};

export default function DmcaPage() {
  return <DmcaView />;
}
