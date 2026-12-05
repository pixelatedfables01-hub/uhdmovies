import type { Metadata } from "next";
import { AdminPageClient } from "@/components/RouteWrappers";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminPageClient />;
}
