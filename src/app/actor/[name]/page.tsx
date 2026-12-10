import type { Metadata } from "next";
import { ActorPageClient } from "@/components/RouteWrappers";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await params;
  let actorName = name;
  try {
    actorName = decodeURIComponent(name);
  } catch {}
  return {
    title: `${actorName} - Movies & TV Shows`,
    description: `Watch all movies and TV shows featuring ${actorName} available in HD on UHDMovies.`,
  };
}

export default function ActorPage() {
  return <ActorPageClient />;
}
