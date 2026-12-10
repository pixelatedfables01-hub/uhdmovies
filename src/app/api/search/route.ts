import { NextRequest, NextResponse } from "next/server";
import {
  fetchCatalogInitialMedia,
  getServerSupabase,
  shouldSkipServerSupabase,
  markServerSupabaseUnhealthy,
} from "@/lib/server-media";

export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const queryLower = q.toLowerCase();
    const results: any[] = [];
    const seenIds = new Set<string>();

    // 1. Query Supabase primary database when configured
    if (!shouldSkipServerSupabase()) {
      try {
        const supabase = getServerSupabase();
        const { data, error } = await supabase
          .from("media")
          .select("*")
          .ilike("title", `%${q}%`)
          .limit(30);
        if (error) {
          const msg = String(error?.message || error?.details || "");
          if (msg.includes("ENOTFOUND") || msg.includes("fetch failed") || msg.includes("AbortError")) {
            markServerSupabaseUnhealthy(true);
          }
        } else if (data) {
          data.forEach((d: any) => {
            const extra = d.subtitles && typeof d.subtitles === "object" ? d.subtitles : {};
            const itemStatus = d.status || extra.status || "Published";
            if (itemStatus === "Draft") return;
            seenIds.add(d.id);
            results.push({
              id: d.id,
              title: d.title || "Untitled",
              type: d.type === "TV" || d.type === "TV_SHOW" ? "TV" : "MOVIE",
              imageUrl: d.image_url || "",
              rating: d.rating || "",
              year: d.year || "",
              quality: d.quality || "HD",
              genre: d.genre || "",
              country: d.country || "",
              network: d.network || "",
              description: d.description || "",
              slug: d.custom_slug || "",
              tmdbId: d.tmdbId || d.tmdb_id || extra.tmdbId || "",
              videoUrl: d.stream_url || "",
              bannerUrl: d.banner_url || extra.bannerUrl || "",
            });
          });
        }
      } catch (err) {
        markServerSupabaseUnhealthy(true);
        console.warn("Supabase search fallback:", err);
      }
    }

    // 2. Also check full catalog pool (covers local store & all published items)
    if (results.length < 20) {
      try {
        const fullPool = await fetchCatalogInitialMedia();
        for (const item of fullPool) {
          if (seenIds.has(item.id)) continue;
          const titleStr = String(item.title || "").toLowerCase();
          if (titleStr.includes(queryLower)) {
            seenIds.add(item.id);
            results.push(item);
          }
        }
      } catch {
        // Ignore pool fallback error
      }
    }

    results.sort((a, b) => {
      const aTitle = String(a.title || "").toLowerCase();
      const bTitle = String(b.title || "").toLowerCase();
      const aStarts = aTitle.startsWith(queryLower);
      const bStarts = bTitle.startsWith(queryLower);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      const aRating = parseFloat(String(a.rating || 0)) || 0;
      const bRating = parseFloat(String(b.rating || 0)) || 0;
      return bRating - aRating || aTitle.localeCompare(bTitle);
    });

    return NextResponse.json({ results: results.slice(0, 20) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
