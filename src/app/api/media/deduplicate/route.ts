import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { deduplicateLocalMediaCatalog } from "@/lib/local-media-store";
import { invalidateServerMediaCache } from "@/lib/server-media";

export async function POST(request: NextRequest) {
  try {
    const isAuthorized = await verifyAdminRequest(request);
    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Unauthorized: Admin authentication required" },
        { status: 401 }
      );
    }

    const result = deduplicateLocalMediaCatalog();
    invalidateServerMediaCache();

    try {
      revalidateTag("media-catalog", { expire: 0 });
      revalidatePath("/", "layout");
      revalidatePath("/movies");
      revalidatePath("/tv-series");
      revalidatePath("/discover");
    } catch {
      // Non-fatal in standalone/dev
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to deduplicate local catalog" },
      { status: 500 }
    );
  }
}
