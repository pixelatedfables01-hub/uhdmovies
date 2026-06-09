import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import fs from "fs";
import path from "path";

const generateSitemap = async () => {
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) {
      console.warn("firebase-applet-config.json not found, skipping sitemap generation.");
      return;
    }

    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

    const canonicalDomain = "https://moviezen.me";
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

    const staticRoutes = ["/", "/discover", "/movies", "/tv-series", "/blog"];
    staticRoutes.forEach((route) => {
      xml += `
  <url>
    <loc>${canonicalDomain}${route}</loc>
    <changefreq>daily</changefreq>
    <priority>${route === "/" ? "1.0" : "0.9"}</priority>
  </url>`;
    });

    const mediaSnapshot = await getDocs(collection(db, "media"));
    mediaSnapshot.forEach((docSnapshot) => {
      const item = docSnapshot.data();
      const typePath = item.type === "MOVIE" ? "movie" : "tv";
      const urlPath = item.slug || docSnapshot.id;
      
      let lastMod = new Date().toISOString();
      if (item.createdAt && typeof item.createdAt.toDate === "function") {
          lastMod = item.createdAt.toDate().toISOString();
      }

      xml += `
  <url>
    <loc>${canonicalDomain}/${typePath}/${urlPath}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

    const blogSnapshot = await getDocs(query(collection(db, "blogs"), where("status", "==", "Published")));
    blogSnapshot.forEach((docSnapshot) => {
      const item = docSnapshot.data();
      const urlPath = item.slug || docSnapshot.id;

      let lastMod = new Date().toISOString();
      if (item.updatedAt && typeof item.updatedAt.toDate === "function") {
          lastMod = item.updatedAt.toDate().toISOString();
      } else if (item.createdAt && typeof item.createdAt.toDate === "function") {
          lastMod = item.createdAt.toDate().toISOString();
      }

      xml += `
  <url>
    <loc>${canonicalDomain}/blog/${urlPath}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

    xml += `\n</urlset>`;

    // Ensure dist directory exists
    const distPath = path.resolve(process.cwd(), "dist");
    if (!fs.existsSync(distPath)) {
      fs.mkdirSync(distPath, { recursive: true });
    }

    // Write both to dist and public (useful for dev and prod)
    fs.writeFileSync(path.resolve(distPath, "sitemap.xml"), xml);
    fs.writeFileSync(path.resolve(process.cwd(), "public/sitemap.xml"), xml);

    console.log("✅ Successfully generated static sitemap.xml");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error generating sitemap:", error);
    process.exit(1);
  }
};

generateSitemap();

