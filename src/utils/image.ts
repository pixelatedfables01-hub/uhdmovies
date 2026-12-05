export type ImageVariant = "thumb" | "poster" | "hero";

const TMDB_SIZE_MAP: Record<ImageVariant, string> = {
  thumb: "w185",
  poster: "w342",
  hero: "w780",
};

export function optimizeImageUrl(
  url: string | undefined | null,
  variant: ImageVariant = "poster"
): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Rewrite TMDB image sizes to match display dimensions and save bandwidth
  if (trimmed.includes("image.tmdb.org/t/p/")) {
    const targetSize = TMDB_SIZE_MAP[variant];
    return trimmed.replace(/\/t\/p\/(?:original|w\d+)\//, `/t/p/${targetSize}/`);
  }

  return trimmed;
}

export function isOptimizableImageSrc(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
