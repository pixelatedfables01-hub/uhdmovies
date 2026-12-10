import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";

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
  tmdbId?: string;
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
  lines.push("", `👉 <a href="${escapeTelegramHtml(watchUrl)}">Watch Now on UHDMovies</a>`);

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
    description: shortDesc || `Watch ${movie.title} in HD on UHDMovies.`,
    color: 0x16a34a,
    fields,
    footer: { text: "UHDMovies • Movie Alert" },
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
      username: "UHDMovies Alerts",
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
      "https://uhdmovie.site"
    ).replace(/\/+$/, "");

    const routeSegment = movie.type === "TV" ? "tv" : "movie";
    const cleanTmdb = String(movie.tmdbId || "").trim().replace(/[^0-9]/g, "");
    const identifier = cleanTmdb || movie.slug?.trim() || movie.id?.trim() || "";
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
