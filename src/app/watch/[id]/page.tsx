import type { Metadata } from "next";
import { WatchPageClient } from "@/components/RouteWrappers";
import {
  fetchMediaItemForSEO,
  fetchRelatedMediaForServer,
  fetchSiteSettingsForServer,
} from "@/lib/server-media";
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
  const [item, siteSettings] = await Promise.all([
    fetchMediaItemForSEO(id),
    fetchSiteSettingsForServer(),
  ]);
  const relatedItems = item
    ? await fetchRelatedMediaForServer(item.type, item.genre || "", item.id)
    : [];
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
      <WatchPageClient
        initialItem={item}
        initialRelated={relatedItems}
        initialSettings={siteSettings}
      />
    </>
  );
}
