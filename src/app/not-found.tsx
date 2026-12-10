import type { Metadata } from "next";
import NotFoundView from "@/views/NotFoundView";

export const metadata: Metadata = {
  title: "404 - Page Not Found",
  description: "The requested page could not be found on UHDMovies.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return <NotFoundView />;
}
