import { WatchPageClient } from "@/components/RouteWrappers";
import {
  fetchMediaItemForSEO,
  fetchRelatedMediaForServer,
  fetchSiteSettingsForServer,
} from "@/lib/server-media";
import { buildWatchJsonLd } from "@/lib/seo-schema";

export async function WatchRouteContent({ id }: { id: string }) {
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
