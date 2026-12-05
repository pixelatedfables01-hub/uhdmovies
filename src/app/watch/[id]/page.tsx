import type { Metadata } from "next";
import { WatchPageClient } from "@/components/RouteWrappers";
import { fetchMediaItemForSEO } from "@/lib/server-media";
import { buildWatchMetadata, buildWatchJsonLd } from "@/lib/seo-schema";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildWatchMetadata(id);
}

export default async function GenericWatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = await fetchMediaItemForSEO(id);
  const { primarySchema, breadcrumbSchema } = buildWatchJsonLd(item);

  return (
    <>
      {primarySchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(primarySchema) }}
        />
      )}
      {breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />
      )}
      <WatchPageClient />
    </>
  );
}
