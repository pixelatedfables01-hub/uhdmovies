import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const viewport: Viewport = {
  themeColor: "#141414",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://uhdmovie.site"),
  title: {
    default: "Watch Free Movies Online HD | UHDMovies Streaming TV Shows",
    template: "%s | UHDMovies",
  },
  description:
    "Stream free HD movies and TV shows on UHDMovies. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.",
  verification: {
    google: "lA274MyMvk4fECrwcKC5MNLHaR6wyU8q-gmazToz3R4",
    other: {
      "p:domain_verify": "a484d331e656f83d1438c2508b493705",
    },
  },
  appleWebApp: {
    title: "UHDMovies",
  },
  manifest: "/site-1.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon-1.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon-1.ico",
    apple: [{ url: "/apple-touch-icon-1.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    url: "https://uhdmovie.site/",
    title: "Watch Free Movies Online HD | UHDMovies Streaming TV Shows",
    description:
      "Stream free HD movies and TV shows on UHDMovies. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.",
    siteName: "UHDMovies",
    images: [
      {
        url: "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png",
        width: 1000,
        height: 1500,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Watch Free Movies Online HD | UHDMovies Streaming TV Shows",
    description:
      "Stream free HD movies and TV shows on UHDMovies. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.",
    images: [
      "https://iillvnrkagibvnisuyth.supabase.co/storage/v1/object/public/moviezen/moviezenog.png",
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "UHDMovies",
    alternateName: ["UHD Movies", "UHDMovies Stream"],
    url: "https://uhdmovie.site/",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: "https://uhdmovie.site/discover?q={search_term_string}",
      },
      "query-input": "required name=search_term_string",
    },
  };

  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "UHDMovies",
    url: "https://uhdmovie.site/",
    logo: "https://uhdmovie.site/logo.png",
  };

  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "UHDMovies",
    url: "https://uhdmovie.site/",
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "All",
    description:
      "Stream free HD movies and TV shows on UHDMovies. Watch latest films, popular series, and top IMDB hits online with smooth streaming. No signup required.",
  };

  const extensionFetchGuardScript = `
    (function() {
      try {
        var originalFetch = typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : undefined;
        var activeFetch = originalFetch;

        Object.defineProperty(window, 'fetch', {
          configurable: true,
          enumerable: true,
          get: function() { return activeFetch || originalFetch; },
          set: function(fn) { activeFetch = fn; }
        });

        if (typeof Window !== 'undefined' && Window.prototype) {
          try {
            Object.defineProperty(Window.prototype, 'fetch', {
              configurable: true,
              enumerable: true,
              get: function() { return activeFetch || originalFetch; },
              set: function(fn) { activeFetch = fn; }
            });
          } catch (_) {}
        }
      } catch (_) {}

      window.addEventListener('error', function(event) {
        var msg = event && event.message ? String(event.message) : '';
        var src = event && event.filename ? String(event.filename) : '';
        var stack = event && event.error && event.error.stack ? String(event.error.stack) : '';
        if (
          msg.indexOf('Cannot set property fetch') !== -1 ||
          msg.indexOf('chrome-extension://') !== -1 ||
          src.indexOf('chrome-extension://') !== -1 ||
          stack.indexOf('chrome-extension://') !== -1 ||
          msg.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1 ||
          src.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1 ||
          stack.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1
        ) {
          if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          if (event.preventDefault) event.preventDefault();
          return true;
        }
      }, true);

      window.addEventListener('unhandledrejection', function(event) {
        var reason = event && event.reason;
        var msg = reason && reason.message ? String(reason.message) : String(reason || '');
        var stack = reason && reason.stack ? String(reason.stack) : '';
        if (
          msg.indexOf('Cannot set property fetch') !== -1 ||
          msg.indexOf('chrome-extension://') !== -1 ||
          stack.indexOf('chrome-extension://') !== -1 ||
          msg.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1 ||
          stack.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1
        ) {
          if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          if (event.preventDefault) event.preventDefault();
        }
      }, true);
    })();
  `;

  return (
    <html lang="en">
      <head>
        <script
          id="extension-fetch-guard"
          dangerouslySetInnerHTML={{ __html: extensionFetchGuardScript }}
        />
        <link
          rel="preconnect"
          href="https://image.tmdb.org"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://iillvnrkagibvnisuyth.supabase.co"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://embed.vidrift.net" />
        <link rel="dns-prefetch" href="https://vidbolt.pro" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }}
        />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
