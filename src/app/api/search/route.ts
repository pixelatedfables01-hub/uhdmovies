import { NextRequest, NextResponse } from "next/server";
import { collection, getDocs } from "firebase/firestore";
import {
  getServerFirestore,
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

    // 1. Query Supabase primary database
    if (!shouldSkipServerSupabase()) {
      try {
        const supabase = getServerSupabase();
        const { data, error } = await supabase
          .from("media")
          .select("*")
          .ilike("title", `%${q}%`)
          .limit(20);
        if (error) {
          const msg = String(error?.message || error?.details || "");
          if (msg.includes("ENOTFOUND") || msg.includes("fetch failed") || msg.includes("AbortError")) {
            markServerSupabaseUnhealthy(true);
          }
        } else if (data) {
          data.forEach((d: any) => {
            seenIds.add(d.id);
            results.push({
              id: d.id,
              title: d.title || "Untitled",
              type: d.type === "TV_SHOW" ? "TV" : d.type || "MOVIE",
              imageUrl: d.image_url || "",
              rating: d.rating || "",
              year: d.year || "",
              quality: d.quality || "HD",
              genre: d.genre || "",
              country: d.country || "",
              network: d.network || "",
              description: d.description || "",
              slug: d.custom_slug || "",
              videoUrl: d.stream_url || "",
              bannerUrl: d.banner_url || "",
            });
          });
        }
      } catch (err) {
        markServerSupabaseUnhealthy(true);
        console.warn("Supabase search fallback:", err);
      }
    }

    // 2. Also include Firestore items if available and not duplicated
    if (results.length < 12) {
      const db = getServerFirestore();
      if (db) {
        try {
          const querySnapshot = await getDocs(collection(db, "media"));
          querySnapshot.forEach((docSnapshot) => {
            if (seenIds.has(docSnapshot.id)) return;
            const data = docSnapshot.data();
            const titleStr = String(data.title || "").toLowerCase();
            if (titleStr.includes(queryLower)) {
              seenIds.add(docSnapshot.id);
              results.push({ id: docSnapshot.id, ...data });
            }
          });
        } catch (err) {
          console.warn("Firestore search fallback:", err);
        }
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

    return NextResponse.json({ results: results.slice(0, 12) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
