import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { verifyAdminRequest } from "@/lib/admin-auth";

const DATA_DIR = path.resolve(process.cwd(), ".data");
const SETTINGS_FILE = path.join(DATA_DIR, "site-settings.json");

interface PersistedSiteSettings {
  adDirectLink: string;
  telegramLink: string;
  discordLink: string;
  facebookLink: string;
  adBannerHeader: string;
  adBannerHeaderMobile: string;
  adBannerWatchTop: string;
  adBannerWatchTopMobile: string;
  adBannerWatchBottom: string;
  adBannerWatchBottomMobile: string;
  adBannerInFeed: string;
  adBannerInFeedMobile: string;
  adBannerFooter: string;
  adBannerFooterMobile: string;
  showAdPlaceholders: boolean;
  updatedAt: number;
}

const DEFAULT_SETTINGS: PersistedSiteSettings = {
  adDirectLink: "",
  telegramLink: "",
  discordLink: "",
  facebookLink: "",
  adBannerHeader: "",
  adBannerHeaderMobile: "",
  adBannerWatchTop: "",
  adBannerWatchTopMobile: "",
  adBannerWatchBottom: "",
  adBannerWatchBottomMobile: "",
  adBannerInFeed: "",
  adBannerInFeedMobile: "",
  adBannerFooter: "",
  adBannerFooterMobile: "",
  showAdPlaceholders: true,
  updatedAt: 0,
};

function sanitizeUrl(raw: unknown): string {
  const trimmed = String(raw || "").trim().slice(0, 1000);
  if (!trimmed) return "";
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function sanitizeBanner(raw: unknown): string {
  return String(raw || "").trim().slice(0, 10000);
}

function readSettingsFile(): PersistedSiteSettings {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = fs.readFileSync(SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_SETTINGS };
    }
    return {
      adDirectLink: sanitizeUrl(parsed.adDirectLink),
      telegramLink: sanitizeUrl(parsed.telegramLink),
      discordLink: sanitizeUrl(parsed.discordLink),
      facebookLink: sanitizeUrl(parsed.facebookLink),
      adBannerHeader: sanitizeBanner(parsed.adBannerHeader),
      adBannerHeaderMobile: sanitizeBanner(parsed.adBannerHeaderMobile),
      adBannerWatchTop: sanitizeBanner(parsed.adBannerWatchTop),
      adBannerWatchTopMobile: sanitizeBanner(parsed.adBannerWatchTopMobile),
      adBannerWatchBottom: sanitizeBanner(parsed.adBannerWatchBottom),
      adBannerWatchBottomMobile: sanitizeBanner(parsed.adBannerWatchBottomMobile),
      adBannerInFeed: sanitizeBanner(parsed.adBannerInFeed),
      adBannerInFeedMobile: sanitizeBanner(parsed.adBannerInFeedMobile),
      adBannerFooter: sanitizeBanner(parsed.adBannerFooter),
      adBannerFooterMobile: sanitizeBanner(parsed.adBannerFooterMobile),
      showAdPlaceholders: typeof parsed.showAdPlaceholders === "boolean" ? parsed.showAdPlaceholders : true,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeSettingsFile(settings: PersistedSiteSettings) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(settings, null, 2), "utf8");
  fs.renameSync(tmpFile, SETTINGS_FILE);
}

export async function GET() {
  const settings = readSettingsFile();
  return NextResponse.json(
    { ok: true, settings },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  try {
    const isAuthorized = await verifyAdminRequest(request);
    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Unauthorized: Admin authentication required" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
    }

    const current = readSettingsFile();
    const next: PersistedSiteSettings = {
      adDirectLink:
        "adDirectLink" in body ? sanitizeUrl(body.adDirectLink) : current.adDirectLink,
      telegramLink:
        "telegramLink" in body ? sanitizeUrl(body.telegramLink) : current.telegramLink,
      discordLink:
        "discordLink" in body ? sanitizeUrl(body.discordLink) : current.discordLink,
      facebookLink:
        "facebookLink" in body ? sanitizeUrl(body.facebookLink) : current.facebookLink,
      adBannerHeader:
        "adBannerHeader" in body ? sanitizeBanner(body.adBannerHeader) : current.adBannerHeader,
      adBannerHeaderMobile:
        "adBannerHeaderMobile" in body
          ? sanitizeBanner(body.adBannerHeaderMobile)
          : current.adBannerHeaderMobile,
      adBannerWatchTop:
        "adBannerWatchTop" in body
          ? sanitizeBanner(body.adBannerWatchTop)
          : current.adBannerWatchTop,
      adBannerWatchTopMobile:
        "adBannerWatchTopMobile" in body
          ? sanitizeBanner(body.adBannerWatchTopMobile)
          : current.adBannerWatchTopMobile,
      adBannerWatchBottom:
        "adBannerWatchBottom" in body
          ? sanitizeBanner(body.adBannerWatchBottom)
          : current.adBannerWatchBottom,
      adBannerWatchBottomMobile:
        "adBannerWatchBottomMobile" in body
          ? sanitizeBanner(body.adBannerWatchBottomMobile)
          : current.adBannerWatchBottomMobile,
      adBannerInFeed:
        "adBannerInFeed" in body ? sanitizeBanner(body.adBannerInFeed) : current.adBannerInFeed,
      adBannerInFeedMobile:
        "adBannerInFeedMobile" in body
          ? sanitizeBanner(body.adBannerInFeedMobile)
          : current.adBannerInFeedMobile,
      adBannerFooter:
        "adBannerFooter" in body ? sanitizeBanner(body.adBannerFooter) : current.adBannerFooter,
      adBannerFooterMobile:
        "adBannerFooterMobile" in body
          ? sanitizeBanner(body.adBannerFooterMobile)
          : current.adBannerFooterMobile,
      showAdPlaceholders:
        "showAdPlaceholders" in body
          ? body.showAdPlaceholders !== false
          : current.showAdPlaceholders,
      updatedAt: Date.now(),
    };

    writeSettingsFile(next);

    return NextResponse.json({
      ok: true,
      settings: next,
    });
  } catch (error: any) {
    console.error("Failed to save site settings:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to save site settings" },
      { status: 500 }
    );
  }
}
