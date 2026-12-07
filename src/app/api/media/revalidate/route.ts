import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { verifyAdminRequest } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  try {
    const isAuthorized = await verifyAdminRequest(request);
    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    revalidateTag("media-catalog", { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({ ok: true, revalidatedAt: Date.now() });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to revalidate catalog cache" },
      { status: 500 }
    );
  }
}
