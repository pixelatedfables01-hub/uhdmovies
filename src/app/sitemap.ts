import type { MetadataRoute } from "next";
import { collection, getDocs } from "firebase/firestore";
import {
  getServerFirestore,
  getServerSupabase,
  shouldSkipServerSupabase,
  markServerSupabaseUnhealthy,
} from "@/lib/server-media";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const canonicalDomain = "https://moviezen.me";
  const entries: MetadataRoute.Sitemap = [
    { url: `${canonicalDomain}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${canonicalDomain}/discover`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/movies`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/tv-series`, changeFrequency: "daily", priority: 0.9 },
    { url: `${canonicalDomain}/collections`, changeFrequency: "daily", priority: 0.9 },
  ];

  const seenUrls = new Set(entries.map((e) => e.url));

  // 1. Include Supabase media & collections
  if (!shouldSkipServerSupabase()) {
    try {
      const supabase = getServerSupabase();
      const [mediaRes, colRes] = await Promise.all([
        supabase.from("media").select("id, type, custom_slug, created_at").limit(1000),
        supabase.from("collections").select("id, slug, updated_at, created_at").limit(500),
      ]);

      if (mediaRes.error || colRes.error) {
        const msg = String(mediaRes.error?.message || colRes.error?.message || "");
        if (msg.includes("ENOTFOUND") || msg.includes("fetch failed")) {
          markServerSupabaseUnhealthy(true);
        }
      }

      const mediaRows = mediaRes.data;
      const collectionRows = colRes.data;

      if (mediaRows) {
        mediaRows.forEach((item: any) => {
          const typePath = item.type === "MOVIE" ? "movie" : "tv";
          const urlPath = item.custom_slug || item.id;
          const url = `${canonicalDomain}/${typePath}/${urlPath}`;
          if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
              url,
              lastModified: item.created_at ? new Date(item.created_at) : new Date(),
              changeFrequency: "weekly",
              priority: 0.8,
            });
          }
        });
      }

      if (collectionRows) {
        collectionRows.forEach((col: any) => {
          const url = `${canonicalDomain}/collections/${col.slug || col.id}`;
          if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
              url,
              lastModified: col.updated_at || col.created_at ? new Date(col.updated_at || col.created_at) : new Date(),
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

  // 2. Include Firestore entries if present
  const db = getServerFirestore();
  if (db) {
    try {
      const querySnapshot = await getDocs(collection(db, "media"));
      querySnapshot.forEach((docSnapshot) => {
        const item = docSnapshot.data();
        const typePath = item.type === "MOVIE" ? "movie" : "tv";
        const urlPath = item.slug || docSnapshot.id;
        const url = `${canonicalDomain}/${typePath}/${urlPath}`;
        if (!seenUrls.has(url)) {
          seenUrls.add(url);
          entries.push({
            url,
            lastModified: item.createdAt?.toDate ? item.createdAt.toDate() : new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
          });
        }
      });

      const collectionsSnapshot = await getDocs(collection(db, "collections"));
      collectionsSnapshot.forEach((docSnapshot) => {
        const item = docSnapshot.data();
        const url = `${canonicalDomain}/collections/${item.slug || docSnapshot.id}`;
        if (!seenUrls.has(url)) {
          seenUrls.add(url);
          entries.push({
            url,
            lastModified: item.updatedAt?.toDate ? item.updatedAt.toDate() : new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
          });
        }
      });
    } catch (error) {
      console.error("Error generating Firestore sitemap entries:", error);
    }
  }

  return entries;
}
