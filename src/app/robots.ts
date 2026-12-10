import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const canonicalDomain = "https://uhdmovie.site";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/admin/",
    },
    sitemap: [
      `${canonicalDomain}/sitemap.xml`,
      `${canonicalDomain}/sitemap_index.xml`,
    ],
  };
}
