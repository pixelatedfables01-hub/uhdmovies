import type { MetadataRoute } from "next";
import {
  getServerSupabase,
  shouldSkipServerSupabase,
  markServerSupabaseUnhealthy,
} from "@/lib/server-media";
import { defaultCollections } from "@/data/defaultCollections";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const canonicalDomain = "https://uhdmovie.site";
  const entries: MetadataRoute.Sitemap = [
    { url: `${canonicalDomain}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${canonicalDomain}/home`, changeFrequency: "daily", priority: 0.95 },
    { url: `${canonicalDomain}/discover`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/movies`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/tv-series`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/collections`, changeFrequency: "daily", priority: 0.9 },
  ];

  const seenUrls = new Set(entries.map((e) => e.url));

  // Include default curated collections (individual movie/TV watch pages are intentionally excluded and marked noindex)
  for (const col of defaultCollections) {
    if (col.status === "Draft") continue;
    const url = `${canonicalDomain}/collections/${col.slug || col.id}`;
    if (!seenUrls.has(url)) {
      seenUrls.add(url);
      entries.push({
        url,
        lastModified: col.createdAt ? new Date(col.createdAt) : new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  }

  // Include Supabase collections
  if (!shouldSkipServerSupabase()) {
    try {
      const supabase = getServerSupabase();
      const colRes = await supabase
        .from("collections")
        .select("id, slug, updated_at, created_at")
        .limit(500);

      if (colRes.error) {
        const msg = String(colRes.error?.message || "");
        if (msg.includes("ENOTFOUND") || msg.includes("fetch failed")) {
          markServerSupabaseUnhealthy(true);
        }
      } else if (colRes.data) {
        colRes.data.forEach((col: any) => {
          const url = `${canonicalDomain}/collections/${col.slug || col.id}`;
          if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
              url,
              lastModified:
                col.updated_at || col.created_at
                  ? new Date(col.updated_at || col.created_at)
                  : new Date(),
              changeFrequency: "weekly",
              priority: 0.8,
            });
          }
        });
      }
    } catch (error) {
      markServerSupabaseUnhealthy(true);
      console.warn("Supabase sitemap query warning:", error);
    }
  }

  return entries;
}
