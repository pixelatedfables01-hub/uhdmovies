import express from "express";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  query,
  where,
  limit,
} from "firebase/firestore";

// Read config at root
const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
let db: any = null;
if (fs.existsSync(configPath)) {
  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

const generateMetaTags = (item: any, url: string) => {
  if (!item) return { meta: "", content: "" };

  const title =
    item.seoTitle ||
    `Watch ${item.title} ${item.year ? `(${item.year})` : ""} Online Free | Full ${item.type === "MOVIE" ? "Movie" : "TV Show"} HD - MovieZen`;
  const desc =
    item.metaDescription ||
    `100% Free! Watch ${item.title} ${item.year ? `(${item.year})` : ""} online in 1080p or 720p HD. NO account required. ${item.description?.substring(0, 100) || ""}...`;
  const image = item.bannerUrl || item.imageUrl || "";

  let keywordsTags = "";
  if (item.keywords && Array.isArray(item.keywords)) {
    keywordsTags = `<meta name="keywords" content="${item.keywords.join(", ")}">`;
  }

  let schemaOrgString = "";
  if (item.schemaMarkup) {
    schemaOrgString =
      typeof item.schemaMarkup === "string"
        ? item.schemaMarkup
        : JSON.stringify(item.schemaMarkup);
  } else {
    // Helper to convert duration string (e.g. "2h 30m" or "120m") to ISO 8601 duration
    const formatDuration = (durationStr?: string) => {
      if (!durationStr) return undefined;
      let hours = 0;
      let minutes = 0;

      const hMatch = durationStr.match(/(\d+)\s*h/i);
      const mMatch = durationStr.match(/(\d+)\s*m/i);

      if (hMatch) hours = parseInt(hMatch[1], 10);
      if (mMatch) minutes = parseInt(mMatch[1], 10);

      if (!hMatch && !mMatch) {
        const justNumbers = durationStr.replace(/\D/g, "");
        if (justNumbers.length > 0) {
          minutes = parseInt(justNumbers, 10);
        }
      }
      return `PT${hours}H${minutes}M`;
    };

    const isMovie = item.type === "MOVIE";
    const parsedDuration =
      formatDuration(item.duration) || (isMovie ? "PT1H30M" : undefined);

    const schemaOrg = {
      "@context": "https://schema.org",
      "@type": isMovie ? "Movie" : "TVSeries",
      name: item.title,
      image: image,
      description: desc,
      datePublished: item.year ? `${item.year}-01-01` : undefined,
      aggregateRating: item.rating
        ? {
            "@type": "AggregateRating",
            ratingValue: item.rating,
            bestRating: "10",
            ratingCount: "100",
          }
        : undefined,
      director: item.cast
        ? { "@type": "Person", name: item.cast[0] }
        : undefined,
      actor: item.cast?.map((a: string) => ({ "@type": "Person", name: a })),
      contentRating: isMovie ? "PG-13" : "TV-14",
      video: {
        "@type": "VideoObject",
        name: item.title,
        description: desc,
        thumbnailUrl: image,
        uploadDate: item.year
          ? `${item.year}-01-01T00:00:00Z`
          : new Date().toISOString(),
        duration: parsedDuration,
      },
    };
    schemaOrgString = JSON.stringify(schemaOrg);
  }

  const meta = `
    <title>${title}</title>
    <link rel="canonical" href="${url}" />
    <meta name="title" content="${title}">
    <meta name="description" content="${desc}">
    ${keywordsTags}
    <meta property="og:type" content="video.movie">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${desc}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1000">
    <meta property="og:image:height" content="1500">
    <meta name="pinterest-rich-pin" content="true">
    <meta property="twitter:card" content="summary_large_image">
    <meta property="twitter:url" content="${url}">
    <meta property="twitter:title" content="${title}">
    <meta property="twitter:description" content="${desc}">
    <meta property="twitter:image" content="${image}">
    <script type="application/ld+json">
      ${schemaOrgString}
    </script>
  `;

  const content = `
    <div itemtype="https://schema.org/${item.type === "MOVIE" ? "Movie" : "TVSeries"}" itemscope>
      <h1 itemprop="name">${title}</h1>
      <p itemprop="description">${desc}</p>
      ${item.imageUrl ? `<img itemprop="image" src="${item.imageUrl}" alt="${item.title}" />` : ""}
      ${item.articleBody ? `<div>${item.articleBody}</div>` : `<p>${item.description || ""}</p>`}
    </div>
  `;

  return { meta, content };
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  app.use((req, res, next) => {
    console.log(`[REQ] ${req.method} ${req.url}`);
    next();
  });

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    const key = process.env.GEMINI_API_KEY;
    res.json({
      status: "ok",
      hasKey: !!key,
      keyLength: key ? key.length : null,
      keyStart: key ? key.substring(0, 4) : null,
    });
  });

  app.get("/robots.txt", (req, res) => {
    const protocol = req.headers["x-forwarded-proto"] || "http";
    const domain = `${protocol}://${req.get("host")}`;
    res.type("text/plain");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(`User-agent: *\nAllow: /\n\nSitemap: ${domain}/sitemap.xml`);
  });

  app.get("/sitemap.xml", async (req, res) => {
    try {
      if (!db) return res.status(500).send("Database not connected");

      const querySnapshot = await getDocs(collection(db, "media"));
      const protocol = req.headers["x-forwarded-proto"] || "http";
      const domain = `${protocol}://${req.get("host")}`;

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;
      xml += `
  <url>
    <loc>${domain}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`;

      querySnapshot.forEach((docSnapshot) => {
        const item = docSnapshot.data();
        const typePath = item.type === "MOVIE" ? "movie" : "tv";
        const urlPath = item.slug || docSnapshot.id;
        xml += `
  <url>
    <loc>${domain}/${typePath}/${urlPath}</loc>
    <lastmod>${item.createdAt?.toDate ? item.createdAt.toDate().toISOString() : new Date().toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
      });

      xml += `\n</urlset>`;
      res.header("Content-Type", "application/xml");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.send(xml);
    } catch (error) {
      console.error("Error generating sitemap:", error);
      res.status(500).send("Error generating sitemap");
    }
  });

  app.get("/api/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q || q.length < 3) {
        return res.json({ results: [] });
      }

      if (!db) {
        return res.status(500).json({ error: "Database not connected" });
      }

      // Fetch all media and filter in memory since case-insensitive partial match is not natively supported by Firestore effectively without extensions like Algolia
      const querySnapshot = await getDocs(collection(db, "media"));
      const allData: any[] = [];
      querySnapshot.forEach((docSnapshot) => {
        allData.push({ id: docSnapshot.id, ...docSnapshot.data() });
      });

      const queryLower = q.toLowerCase();
      const results = allData
        .filter(
          (item) => item.title && item.title.toLowerCase().includes(queryLower),
        )
        .slice(0, 10);

      res.json({ results });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  const renderDynamicSEO = async (req: express.Request, html: string) => {
    let resultHtml = html;
    const protocol = req.headers["x-forwarded-proto"] || "http";
    const host = req.get("host");
    const domain = `${protocol}://${host}`;

    // Clean URL for canonical (remove query string and hash)
    const cleanPath = req.originalUrl.split("?")[0].split("#")[0];
    let canonicalDomain = domain;

    // Enforce production domain for canonical to prevent indexing render/netlify domains
    if (
      domain.includes("moviezen.onrender.com") ||
      domain.includes("moviezen.netlify.app")
    ) {
      canonicalDomain = "https://moviezen.me";
    }
    const canonicalUrl = `${canonicalDomain}${cleanPath}`;

    // fullUrl is still used for OG tags if needed, but we should probably use canonicalUrl there too
    const fullUrl = `${domain}${req.originalUrl}`;

    if (
      (req.originalUrl.startsWith("/movie/") ||
        req.originalUrl.startsWith("/tv/")) &&
      db
    ) {
      try {
        const id = req.originalUrl.split("/").pop();
        if (id) {
          const pathId = id.split("?")[0];
          let item = null;

          if (pathId.length === 20) {
            const docRef = doc(db, "media", pathId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              item = docSnap.data();
            }
          }

          if (!item) {
            const slugQuery = query(
              collection(db, "media"),
              where("slug", "==", pathId),
              limit(1),
            );
            const slugSnap = await getDocs(slugQuery);
            if (!slugSnap.empty) {
              item = slugSnap.docs[0].data();
            }
          }

          if (item) {
            // Use canonicalUrl for meta tags to prevent duplicate indexing
            const { meta, content } = generateMetaTags(item, canonicalUrl);

            // Inject before </head>
            resultHtml = resultHtml.replace("</head>", `${meta}\n</head>`);
            resultHtml = resultHtml.replace(/<title>.*?<\/title>/, "");

            // Inject content into body for bots
            resultHtml = resultHtml.replace(
              "<body>",
              `<body>\n<div id="ssr-content" style="position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0;">${content}</div>`,
            );
          }
        }
      } catch (err) {
        console.error("Error applying SEO metadata:", err);
      }
    } else {
      let title = "MovieZen - Watch Free Movies & TV Shows Online";
      let desc =
        "Watch Free Movies and TV Shows Online in HD quality without registration. Fast streaming, low ads, highly updated.";
      let keywords =
        "watch movies online, free movies, 123movies, fmovies, yesmovies, putlocker, free tv shows, streaming, moviezen";

      if (req.originalUrl.startsWith("/movies")) {
        title = "Watch HD Movies Online Free - No Sign Up | MovieZen";
        desc =
          "Watch the latest movies online for free in 1080p/720p HD. Explore thousands of free movies by genre, year, or popularity with fast streaming links.";
        keywords =
          "watch free movies, free movies streaming, 123movies, fmovies, watch movies online no sign up, moviezen movies";
      } else if (req.originalUrl.startsWith("/tv-series")) {
        title = "Watch Free TV Series Online - Full Episodes HD | MovieZen";
        desc =
          "Watch full episodes of your favorite TV shows online for free in HD. Fast streaming, daily updates of the latest TV series. No account needed.";
        keywords =
          "watch tv shows online, free tv series, stream tv shows free, streaming tv, fmovies tv, 123movies tv, putlocker tv series";
      } else if (req.originalUrl.startsWith("/discover")) {
        title = "Discover Trending Movies & TV Shows | MovieZen";
        desc =
          "Find the hottest trending movies and top-rated TV series. Explore personalized recommendations and discover what to watch next.";
        keywords =
          "discover movies, find tv shows, trending movies, top rated tv series, movie recommendations, moviezen discover";
      }

      const metaTags = `
        <title>${title}</title>
        <link rel="canonical" href="${canonicalUrl}" />
        <meta name="title" content="${title}">
        <meta name="description" content="${desc}">
        <meta name="keywords" content="${keywords}">
        <meta property="og:type" content="website">
        <meta property="og:url" content="${canonicalUrl}">
        <meta property="og:title" content="${title}">
        <meta property="og:description" content="${desc}">
      `;
      resultHtml = resultHtml.replace("</head>", `${metaTags}\n</head>`);
      resultHtml = resultHtml.replace(/<title>.*?<\/title>/, "");
    }
    return resultHtml;
  };

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.use("*", async (req, res, next) => {
      try {
        const template = fs.readFileSync(
          path.resolve(process.cwd(), "index.html"),
          "utf-8",
        );
        let html = await vite.transformIndexHtml(req.originalUrl, template);
        html = await renderDynamicSEO(req, html);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, { index: false })); // Disable index fallback from static
    app.get("*", async (req, res) => {
      try {
        const template = fs.readFileSync(
          path.join(distPath, "index.html"),
          "utf-8",
        );
        const html = await renderDynamicSEO(req, template);

        // Cloudflare Edge Caching - Cache at the edge for 1 hour, serve stale while revalidating for 24 hours.
        // This ensures US users get TTFB (Time To First Byte) under 50ms from Cloudflare's CDN.
        res.setHeader(
          "Cache-Control",
          "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
        );

        res.send(html);
      } catch (e) {
        res.status(500).end();
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
