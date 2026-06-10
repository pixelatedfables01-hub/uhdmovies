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
  const image = item.bannerUrl || item.imageUrl || "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png";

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
        thumbnailUrl: image || "https://moviezen.me/apple-touch-icon.png",
        uploadDate: item.year
          ? `${item.year}-01-01T00:00:00Z`
          : new Date().toISOString(),
        embedUrl: url,
        ...(item.videoUrl && { contentUrl: item.videoUrl }),
        duration: parsedDuration || "PT1H30M",
      },
    };
    schemaOrgString = JSON.stringify(schemaOrg);
  }

  let breadcrumbSchemaString = "";
  if (url) {
    try {
      const urlObj = new URL(url);
      const origin = urlObj.origin;
      const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": origin
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": item.type === "MOVIE" ? "Movies" : "TV Shows",
            "item": `${origin}/${item.type === "MOVIE" ? "movies" : "tv-series"}`
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": item.title,
            "item": url
          }
        ]
      };
      breadcrumbSchemaString = `\n    <script type="application/ld+json">\n      ${JSON.stringify(breadcrumbSchema)}\n    </script>`;
    } catch (e) {
      console.error("Invalid URL for breadcrumbs schema:", url);
    }
  }

  const meta = `
    <title data-rh="true">${title}</title>
    <link rel="canonical" href="${url}" data-rh="true" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" data-rh="true">
    <meta name="title" content="${title}" data-rh="true">
    <meta name="description" content="${desc}" data-rh="true">
    ${keywordsTags ? keywordsTags.replace('>', ' data-rh="true">') : ''}
    <meta property="og:type" content="video.movie" data-rh="true">
    <meta property="og:url" content="${url}" data-rh="true">
    <meta property="og:title" content="${title}" data-rh="true">
    <meta property="og:description" content="${desc}" data-rh="true">
    <meta property="og:image" content="${image}" data-rh="true">
    <meta property="og:image:width" content="1000" data-rh="true">
    <meta property="og:image:height" content="1500" data-rh="true">
    <meta property="og:logo" content="https://moviezen.me/logo.png" data-rh="true">
    <meta name="pinterest-rich-pin" content="true" data-rh="true">
    <meta property="twitter:card" content="summary_large_image" data-rh="true">
    <meta property="twitter:url" content="${url}" data-rh="true">
    <meta property="twitter:title" content="${title}" data-rh="true">
    <meta property="twitter:description" content="${desc}" data-rh="true">
    <meta property="twitter:image" content="${image}" data-rh="true">
    <script type="application/ld+json" data-rh="true">
      ${schemaOrgString}
    </script>${breadcrumbSchemaString.replace('<script', '<script data-rh="true"')}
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

  // Security Headers including HSTS
  app.use((req, res, next) => {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    next();
  });

  // Removed request logging to prevent console spam
  // app.use((req, res, next) => {
  //   console.log(`[REQ] ${req.method} ${req.url}`);
  //   next();
  // });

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
    let canonicalDomain = domain;
    if (domain.includes("moviezen.onrender.com") || domain.includes("moviezen.netlify.app") || domain.includes("run.app")) {
      canonicalDomain = "https://moviezen.me";
    }
    
    res.type("text/plain");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(`User-agent: *\nAllow: /\n\nSitemap: ${canonicalDomain}/sitemap.xml`);
  });

  app.get("/sitemap.xml", async (req, res) => {
    res.header("Content-Type", "application/xml");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    try {
      if (!db) {
        return res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><error>Database not connected</error>');
      }

      const querySnapshot = await getDocs(collection(db, "media"));
      const protocol = req.headers["x-forwarded-proto"] || "http";
      const domain = `${protocol}://${req.get("host")}`;
      let canonicalDomain = domain;
      if (domain.includes("moviezen.onrender.com") || domain.includes("moviezen.netlify.app") || domain.includes("run.app")) {
        canonicalDomain = "https://moviezen.me";
      }

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;
      xml += `
  <url>
    <loc>${canonicalDomain}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${canonicalDomain}/discover</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${canonicalDomain}/movies</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${canonicalDomain}/tv-series</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${canonicalDomain}/blog</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>`;

      querySnapshot.forEach((docSnapshot) => {
        const item = docSnapshot.data();
        const typePath = item.type === "MOVIE" ? "movie" : "tv";
        const urlPath = item.slug || docSnapshot.id;
        xml += `
  <url>
    <loc>${canonicalDomain}/${typePath}/${urlPath}</loc>
    <lastmod>${item.createdAt?.toDate ? item.createdAt.toDate().toISOString() : new Date().toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
      });

      const blogSnapshot = await getDocs(
        query(collection(db, "blogs"), where("status", "==", "Published"))
      );
      blogSnapshot.forEach((docSnapshot) => {
        const item = docSnapshot.data();
        xml += `
  <url>
    <loc>${canonicalDomain}/blog/${item.slug || docSnapshot.id}</loc>
    <lastmod>${item.updatedAt?.toDate ? item.updatedAt.toDate().toISOString() : (item.createdAt?.toDate ? item.createdAt.toDate().toISOString() : new Date().toISOString())}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
      });

      xml += `\n</urlset>`;
      res.send(xml);
    } catch (error) {
      console.error("Error generating sitemap:", error);
      res.status(500).send(`<?xml version="1.0" encoding="UTF-8"?><error>Error generating sitemap</error>`);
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
    let cleanPath = req.originalUrl.split("?")[0].split("#")[0];
    if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
      cleanPath = cleanPath.slice(0, -1);
    }
    
    let canonicalDomain = domain.replace(/^http:\/\//i, 'https://');

    // Enforce production domain for canonical to prevent indexing render/netlify domains
    if (
      domain.includes("moviezen.onrender.com") ||
      domain.includes("moviezen.netlify.app") ||
      domain.includes("run.app") ||
      domain.includes("moviezen.me")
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
            const pathType = item.type === 'MOVIE' ? 'movie' : 'tv';
            const definitivePath = `/${pathType}/${item.slug || item.id}`;
            const itemCanonicalUrl = `${canonicalDomain}${definitivePath}`;
            
            // Use itemCanonicalUrl for meta tags to prevent duplicate indexing
            const { meta, content } = generateMetaTags(item, itemCanonicalUrl);

            // Remove original static tags to prevent duplicates
            resultHtml = resultHtml.replace(/<title>.*?<\/title>/, '');
            resultHtml = resultHtml.replace(/<meta name="description" content="[^"]*"\s*\/?>/, '');
            
            // Inject before </head>
            resultHtml = resultHtml.replace("</head>", `${meta}\n</head>`);

            // Inject content into body for bots
            resultHtml = resultHtml.replace(
              "<body>",
              `<body>\n<noscript id="ssr-content" data-rh="true">${content}</noscript>`,
            );
          }
        }
      } catch (err) {
        console.error("Error applying SEO metadata:", err);
      }
    } else if (req.originalUrl.startsWith("/blog/") && db) {
      try {
        const id = req.originalUrl.split("/").pop();
        if (id) {
          const pathId = id.split("?")[0];
          let blogItem = null;

          const slugQuery = query(
            collection(db, "blogs"),
            where("slug", "==", pathId),
            limit(1)
          );
          const slugSnap = await getDocs(slugQuery);
          if (!slugSnap.empty) {
            blogItem = slugSnap.docs[0].data();
          }

          if (blogItem) {
            const definitivePath = `/blog/${blogItem.slug || pathId}`;
            const blogCanonicalUrl = `${canonicalDomain}${definitivePath}`;
            const bTitle = blogItem.seoTitle || blogItem.title;
            const bDesc = blogItem.metaDescription || blogItem.excerpt || "";
            const bKeywords = blogItem.keywords ? blogItem.keywords.join(", ") : "";
            const bImg = blogItem.imageUrl || "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png";
            
            const schemaOrg = {
              "@context": "https://schema.org",
              "@type": "BlogPosting",
              "headline": bTitle,
              "image": bImg,
              "author": {
                "@type": "Person",
                "name": blogItem.author || "MovieZen Admin"
              },
              "description": bDesc,
              "datePublished": blogItem.createdAt?.toDate ? blogItem.createdAt.toDate().toISOString() : new Date().toISOString()
            };

            const meta = `
              <title data-rh="true">${bTitle}</title>
              <link rel="canonical" href="${blogCanonicalUrl}" data-rh="true" />
              <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" data-rh="true" />
              <meta name="description" content="${bDesc}" data-rh="true" />
              <meta name="keywords" content="${bKeywords}" data-rh="true" />
              <meta property="og:title" content="${bTitle}" data-rh="true" />
              <meta property="og:description" content="${bDesc}" data-rh="true" />
              <meta property="og:image" content="${bImg}" data-rh="true" />
              <meta property="og:url" content="${blogCanonicalUrl}" data-rh="true" />
              <meta property="og:type" content="article" data-rh="true" />
              <meta property="og:logo" content="https://moviezen.me/logo.png" data-rh="true" />
              <meta name="twitter:card" content="summary_large_image" data-rh="true" />
              <meta name="twitter:title" content="${bTitle}" data-rh="true" />
              <meta name="twitter:description" content="${bDesc}" data-rh="true" />
              <meta name="twitter:image" content="${bImg}" data-rh="true" />
              <script type="application/ld+json" data-rh="true">
                ${JSON.stringify(schemaOrg)}
              </script>
            `;
            
            // Remove original static tags to prevent duplicates
            resultHtml = resultHtml.replace(/<title>.*?<\/title>/, '');
            resultHtml = resultHtml.replace(/<meta name="description" content="[^"]*"\s*\/?>/, '');
            
            resultHtml = resultHtml.replace("</head>", `${meta}\n</head>`);
            resultHtml = resultHtml.replace(
              "<body>",
              `<body>\n<noscript id="ssr-content" data-rh="true"><h1>${blogItem.title}</h1><p>${blogItem.content}</p></noscript>`,
            );
          }
        }
      } catch (err) {
        console.error("Error applying blog SEO metadata:", err);
      }
    } else {
      let title = "Watch Free Movies Online HD | Moviezen Streaming TV Shows";
      let desc =
        "Stream free HD movies and TV shows on Moviezen. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.";
      let keywords =
        "free movie streaming websites, free online movie streaming sites, free sites to watch movies, watch movies online, free movies, streaming";

      if (req.originalUrl.startsWith("/movies")) {
        title = "Best Free Movie Streaming Websites for HD Movies | MovieZen";
        desc =
          "Looking for free movie streaming websites? MovieZen is your go-to among free online movie streaming sites to watch HD movies online for free in 1080p/720p with no sign-up.";
        keywords =
          "free movie streaming websites, free sites to watch movies, free movies streaming, watch movies online no sign up, top free movie sites";
      } else if (req.originalUrl.startsWith("/tv-series")) {
        title = "Top Free Online Movie Streaming Sites for TV Series | MovieZen";
        desc =
          "Discover one of the top free online movie streaming sites. Watch full episodes of your favorite TV shows online for free in HD on free sites to watch movies.";
        keywords =
          "free movie streaming websites, free online movie streaming sites, watch tv series free, free tv streaming, watch full episodes online, watch tv shows online, free tv series, stream tv shows free";
      } else if (req.originalUrl.startsWith("/discover")) {
        title = "Discover Trending on Free Movie Streaming Websites | MovieZen";
        desc =
          "Find the hottest trending movies and top-rated TV series on one of the top free movie streaming websites. Discover what to watch next on free sites to watch movies.";
        keywords =
          "free movie streaming websites, free sites to watch movies, discover movies, find tv shows, trending movies, movie recommendations";
      }

      let metaTags = `
        <title data-rh="true">${title}</title>
        <link rel="canonical" href="${canonicalUrl}" data-rh="true" />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" data-rh="true" />
        <meta name="title" content="${title}" data-rh="true">
        <meta name="description" content="${desc}" data-rh="true">
        <meta name="keywords" content="${keywords}" data-rh="true">
        <meta property="og:type" content="website" data-rh="true">
        <meta property="og:url" content="${canonicalUrl}" data-rh="true">
        <meta property="og:title" content="${title}" data-rh="true">
        <meta property="og:description" content="${desc}" data-rh="true">
        <meta property="og:image" content="https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png" data-rh="true">
        <meta property="og:image:width" content="1000" data-rh="true">
        <meta property="og:image:height" content="1500" data-rh="true">
        <meta property="og:logo" content="https://moviezen.me/logo.png" data-rh="true">
      `;
      
      // Remove original static tags to prevent duplicates
      resultHtml = resultHtml.replace(/<title>.*?<\/title>/, '');
      resultHtml = resultHtml.replace(/<meta name="description" content="[^"]*"\s*\/?>/, '');
      
      resultHtml = resultHtml.replace("</head>", `${metaTags}\n</head>`);
    }
    // Fix Render Blocking CSS
    resultHtml = resultHtml.replace(
      /<link rel="stylesheet"([^>]+)>/g,
      '<link rel="preload" as="style"$1 onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet"$1></noscript>'
    );
    return resultHtml;
  };

  const isValidRoute = (url: string) => {
    const p = url.split("?")[0].split("#")[0];
    const validPaths = [
      /^\/$/,
      /^\/discover\/?$/,
      /^\/movies\/?$/,
      /^\/tv-series\/?$/,
      /^\/channels\/?$/,
      /^\/admin\/?$/,
      /^\/movie\/[^\/]+$/,
      /^\/tv\/[^\/]+$/,
      /^\/blog\/?$/,
      /^\/blog\/[^\/]+$/,
      /^\/dmca\/?$/,
      /^\/disclaimer\/?$/
    ];
    return validPaths.some((regex) => regex.test(p));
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
        const status = isValidRoute(req.originalUrl) ? 200 : 404;
        res.status(status).set({ "Content-Type": "text/html" }).end(html);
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
        const status = isValidRoute(req.originalUrl) ? 200 : 404;
        res.status(status).send(html);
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
