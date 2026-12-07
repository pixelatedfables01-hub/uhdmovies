import { WatchPageClient } from "@/components/WatchPageClient";
import {
  fetchMediaItemForSEO,
  fetchSiteSettingsForServer,
} from "@/lib/server-media";
import { buildWatchJsonLd } from "@/lib/seo-schema";

export async function WatchRouteContent({ id }: { id: string }) {
  const [item, siteSettings] = await Promise.all([
    fetchMediaItemForSEO(id),
    fetchSiteSettingsForServer(),
  ]);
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
        initialSettings={siteSettings}
      />
    </>
  );
}
