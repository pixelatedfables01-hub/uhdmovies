import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

export interface SocialAlertConfig {
  siteBaseUrl?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  discordWebhookUrl?: string;
  facebookPageId?: string;
  facebookPageAccessToken?: string;
  facebookWebhookUrl?: string;
}

export interface MovieAlertPayload {
  id?: string;
  slug?: string;
  title: string;
  type?: "MOVIE" | "TV";
  year?: string;
  quality?: string;
  rating?: string;
  genre?: string;
  genres?: string[];
  description?: string;
  imageUrl?: string;
  bannerUrl?: string;
  customMessage?: string;
}

type ChannelStatus = "sent" | "skipped" | "error";

interface ChannelResult {
  status: ChannelStatus;
  message: string;
}

function getAllowedAdminEmails(): string[] {
  const defaults = [
    "moviesclip808@gmail.com",
    "admin@admin.com",
    "sampat0529@gmail.com",
    "sampathwork888@gmail.com",
  ];
  const envList = process.env.NEXT_PUBLIC_ADMIN_EMAILS || process.env.VITE_ADMIN_EMAILS || "";
  if (envList) {
    for (const entry of envList.split(",")) {
      const clean = entry.trim().toLowerCase();
      if (clean) defaults.push(clean);
    }
  }
  return defaults.map((e) => e.toLowerCase());
}

function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return raw?.apiKey || null;
  } catch {
    return null;
  }
}

async function verifyAdminRequest(request: NextRequest): Promise<boolean> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return false;

  const allowedEmails = getAllowedAdminEmails();

  // 1. Verify Firebase ID Token via Identity Toolkit REST API
  const firebaseApiKey = getFirebaseApiKey();
  if (firebaseApiKey) {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: token }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const email = data?.users?.[0]?.email?.toLowerCase();
        if (email && allowedEmails.includes(email)) {
          return true;
        }
      }
    } catch {
      // Try Supabase auth below
    }
  }

  // 2. Verify Supabase JWT if configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseKey) {
    try {
      const sb = createClient(supabaseUrl, supabaseKey);
      const { data, error } = await sb.auth.getUser(token);
      if (!error && data?.user) {
        const u = data.user;
        const email = u.email?.toLowerCase();
        if (
          u.app_metadata?.role === "admin" ||
          u.app_metadata?.is_admin === true ||
          u.user_metadata?.role === "admin" ||
          (email && allowedEmails.includes(email))
        ) {
          return true;
        }
      }
    } catch {
      // ignore
    }
  }

  return false;
}

function escapeTelegramHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function sendToTelegram(
  botToken: string,
  chatId: string,
  movie: MovieAlertPayload,
  watchUrl: string,
  genresText: string,
  shortDesc: string
): Promise<ChannelResult> {
  if (!botToken || !chatId) {
    return { status: "skipped", message: "Telegram Bot Token or Channel ID not configured" };
  }

  const typeLabel = movie.type === "TV" ? "TV Series" : "Movie";
  const lines = [
    `🎬 <b>${escapeTelegramHtml(movie.title)}</b>${movie.year ? ` (${escapeTelegramHtml(movie.year)})` : ""}`,
    `📺 <b>Type:</b> ${typeLabel}${movie.quality ? `  •  🎞 <b>Quality:</b> ${escapeTelegramHtml(movie.quality)}` : ""}`,
  ];
  if (movie.rating || genresText) {
    const parts: string[] = [];
    if (movie.rating) parts.push(`⭐ <b>IMDb:</b> ${escapeTelegramHtml(movie.rating)}`);
    if (genresText) parts.push(`🎭 ${escapeTelegramHtml(genresText)}`);
    lines.push(parts.join("  |  "));
  }
  if (movie.customMessage?.trim()) {
    lines.push("", `🔥 ${escapeTelegramHtml(movie.customMessage.trim())}`);
  }
  if (shortDesc) {
    lines.push("", escapeTelegramHtml(shortDesc));
  }
  lines.push("", `👉 <a href="${escapeTelegramHtml(watchUrl)}">Watch Now on MovieZen</a>`);

  const caption = lines.join("\n").slice(0, 1020);
  const replyMarkup = {
    inline_keyboard: [[{ text: "▶ Watch Now", url: watchUrl }]],
  };

  if (isSafeHttpUrl(movie.imageUrl)) {
    const photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        photo: movie.imageUrl!.trim(),
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      }),
    });
    if (photoRes.ok) {
      return { status: "sent", message: "Sent photo alert to Telegram" };
    }
    // Fall back to text message if Telegram rejects remote image URL
  }

  const msgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: lines.join("\n").slice(0, 4000),
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    }),
  });

  if (!msgRes.ok) {
    const errBody = await msgRes.text().catch(() => "");
    let reason = `HTTP ${msgRes.status}`;
    try {
      const parsed = JSON.parse(errBody);
      if (parsed?.description) reason = parsed.description;
    } catch {}
    return { status: "error", message: `Telegram error: ${reason}` };
  }

  return { status: "sent", message: "Sent alert to Telegram" };
}

async function sendToDiscord(
  webhookUrl: string,
  movie: MovieAlertPayload,
  watchUrl: string,
  genresText: string,
  shortDesc: string
): Promise<ChannelResult> {
  if (!webhookUrl) {
    return { status: "skipped", message: "Discord Webhook URL not configured" };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(webhookUrl.trim());
  } catch {
    return { status: "error", message: "Invalid Discord Webhook URL" };
  }

  if (
    parsedUrl.protocol !== "https:" ||
    !(
      parsedUrl.hostname === "discord.com" ||
      parsedUrl.hostname === "discordapp.com" ||
      parsedUrl.hostname.endsWith(".discord.com")
    )
  ) {
    return { status: "error", message: "Discord Webhook URL must be a discord.com HTTPS webhook" };
  }

  const typeLabel = movie.type === "TV" ? "TV Series" : "Movie";
  const fields: { name: string; value: string; inline: boolean }[] = [
    { name: "Type", value: typeLabel, inline: true },
  ];
  if (movie.quality) fields.push({ name: "Quality", value: movie.quality, inline: true });
  if (movie.rating) fields.push({ name: "IMDb", value: `⭐ ${movie.rating}`, inline: true });
  if (genresText) fields.push({ name: "Genre", value: genresText, inline: false });

  const embed: any = {
    title: `${movie.title}${movie.year ? ` (${movie.year})` : ""}`,
    url: watchUrl,
    description: shortDesc || `Watch ${movie.title} in HD on MovieZen.`,
    color: 0xe50914,
    fields,
    footer: { text: "MovieZen • Movie Alert" },
    timestamp: new Date().toISOString(),
  };

  if (isSafeHttpUrl(movie.bannerUrl || movie.imageUrl)) {
    embed.image = { url: (movie.bannerUrl || movie.imageUrl)!.trim() };
  }
  if (isSafeHttpUrl(movie.imageUrl)) {
    embed.thumbnail = { url: movie.imageUrl!.trim() };
  }

  const res = await fetch(parsedUrl.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "MovieZen Alerts",
      content: movie.customMessage?.trim()
        ? `🔥 **${movie.customMessage.trim()}**\n👉 ${watchUrl}`
        : `🎬 **New ${typeLabel} Added!** Watch now: ${watchUrl}`,
      embeds: [embed],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { status: "error", message: `Discord error (${res.status}): ${errText || "Request failed"}` };
  }

  return { status: "sent", message: "Sent embed alert to Discord" };
}

async function sendToFacebook(
  pageId: string,
  pageAccessToken: string,
  webhookUrl: string,
  movie: MovieAlertPayload,
  watchUrl: string,
  genresText: string,
  shortDesc: string
): Promise<ChannelResult> {
  const typeLabel = movie.type === "TV" ? "TV Series" : "Movie";
  const messageLines = [
    `🎬 ${movie.title}${movie.year ? ` (${movie.year})` : ""} — Now Available!`,
    `${typeLabel}${movie.quality ? ` | ${movie.quality}` : ""}${movie.rating ? ` | IMDb ⭐ ${movie.rating}` : ""}`,
    genresText ? `🎭 ${genresText}` : "",
    movie.customMessage?.trim() ? `🔥 ${movie.customMessage.trim()}` : "",
    shortDesc ? `\n${shortDesc}` : "",
    `\n▶ Watch Now: ${watchUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  if (pageId && pageAccessToken) {
    const fbRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId.trim())}/feed`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageLines,
          link: watchUrl,
          access_token: pageAccessToken.trim(),
        }),
      }
    );

    if (!fbRes.ok) {
      const errBody = await fbRes.text().catch(() => "");
      let reason = `HTTP ${fbRes.status}`;
      try {
        const parsed = JSON.parse(errBody);
        if (parsed?.error?.message) reason = parsed.error.message;
      } catch {}
      return { status: "error", message: `Facebook Graph API error: ${reason}` };
    }

    return { status: "sent", message: "Published post to Facebook Page" };
  }

  if (webhookUrl) {
    if (!isSafeHttpUrl(webhookUrl)) {
      return { status: "error", message: "Invalid Facebook Webhook URL" };
    }
    const hookRes = await fetch(webhookUrl.trim(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "movie_alert",
        title: movie.title,
        type: movie.type || "MOVIE",
        year: movie.year || "",
        quality: movie.quality || "HD",
        rating: movie.rating || "",
        genres: genresText,
        description: shortDesc,
        imageUrl: movie.imageUrl || "",
        bannerUrl: movie.bannerUrl || "",
        watchUrl,
        message: messageLines,
      }),
    });

    if (!hookRes.ok) {
      return { status: "error", message: `Facebook Webhook error: HTTP ${hookRes.status}` };
    }

    return { status: "sent", message: "Triggered Facebook alert webhook" };
  }

  return {
    status: "skipped",
    message: "Facebook Page Token or Webhook URL not configured",
  };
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

    const body = await request.json();
    const movie = body?.movie as MovieAlertPayload | undefined;
    const clientConfig = (body?.config || {}) as SocialAlertConfig;

    if (!movie?.title) {
      return NextResponse.json({ error: "Movie title is required" }, { status: 400 });
    }

    const baseUrl = (
      clientConfig.siteBaseUrl?.trim() ||
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      request.nextUrl.origin
    ).replace(/\/+$/, "");

    const routeSegment = movie.type === "TV" ? "tv" : "movie";
    const identifier = movie.slug?.trim() || movie.id?.trim() || "";
    const watchUrl = identifier
      ? `${baseUrl}/${routeSegment}/${encodeURIComponent(identifier)}`
      : baseUrl;

    const genresText =
      Array.isArray(movie.genres) && movie.genres.length > 0
        ? movie.genres.filter(Boolean).join(", ")
        : movie.genre || "";

    const rawDesc = String(movie.description || "").replace(/\s+/g, " ").trim();
    const shortDesc = rawDesc.length > 260 ? `${rawDesc.slice(0, 257)}...` : rawDesc;

    const telegramBotToken =
      clientConfig.telegramBotToken?.trim() || process.env.TELEGRAM_BOT_TOKEN || "";
    const telegramChatId =
      clientConfig.telegramChatId?.trim() || process.env.TELEGRAM_CHAT_ID || "";
    const discordWebhookUrl =
      clientConfig.discordWebhookUrl?.trim() || process.env.DISCORD_WEBHOOK_URL || "";
    const facebookPageId =
      clientConfig.facebookPageId?.trim() || process.env.FACEBOOK_PAGE_ID || "";
    const facebookPageAccessToken =
      clientConfig.facebookPageAccessToken?.trim() || process.env.FACEBOOK_PAGE_ACCESS_TOKEN || "";
    const facebookWebhookUrl =
      clientConfig.facebookWebhookUrl?.trim() || process.env.FACEBOOK_WEBHOOK_URL || "";

    const [tgRes, dcRes, fbRes] = await Promise.allSettled([
      sendToTelegram(telegramBotToken, telegramChatId, movie, watchUrl, genresText, shortDesc),
      sendToDiscord(discordWebhookUrl, movie, watchUrl, genresText, shortDesc),
      sendToFacebook(
        facebookPageId,
        facebookPageAccessToken,
        facebookWebhookUrl,
        movie,
        watchUrl,
        genresText,
        shortDesc
      ),
    ]);

    const normalizeResult = (res: PromiseSettledResult<ChannelResult>, name: string): ChannelResult =>
      res.status === "fulfilled"
        ? res.value
        : { status: "error", message: `${name} failed: ${res.reason?.message || "Unknown error"}` };

    const results = {
      telegram: normalizeResult(tgRes, "Telegram"),
      discord: normalizeResult(dcRes, "Discord"),
      facebook: normalizeResult(fbRes, "Facebook"),
    };

    const sentCount = Object.values(results).filter((r) => r.status === "sent").length;
    const errorCount = Object.values(results).filter((r) => r.status === "error").length;

    return NextResponse.json({
      ok: sentCount > 0 || errorCount === 0,
      watchUrl,
      sentCount,
      errorCount,
      results,
    });
  } catch (error: any) {
    console.error("Social alert broadcast error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to send social media alerts" },
      { status: 500 }
    );
  }
}
