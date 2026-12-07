import { WatchPageClient } from "@/components/WatchPageClient";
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
  const relatedPromise = item
    ? fetchRelatedMediaForServer(
        item.type,
        item.genres && item.genres.length > 0 ? item.genres : item.genre || "",
        item.id
      )
    : Promise.resolve([]);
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
        initialRelatedPromise={relatedPromise}
        initialSettings={siteSettings}
      />
    </>
  );
}
