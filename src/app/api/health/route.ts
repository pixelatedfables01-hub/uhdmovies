import { NextResponse } from "next/server";

export async function GET() {
  const key = process.env.GEMINI_API_KEY;
  return NextResponse.json({
    status: "ok",
    hasKey: !!key,
    keyLength: key ? key.length : null,
    keyStart: key ? key.substring(0, 4) : null,
  });
}
