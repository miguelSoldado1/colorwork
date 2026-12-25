import pixelifySans400 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2?url";
import pixelifySans600 from "@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2?url";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import { initializeAnalytics } from "@/analytics/posthog";
import { AppErrorBoundary } from "@/components/app/app-error-boundary";
import { NotFoundPage } from "@/components/app/not-found-page";
import { Toaster } from "@/components/ui/toaster";
import { useServiceWorkerUpdates } from "@/pwa/use-service-worker-updates";
import { ProgressQueryInvalidation } from "@/query/progress-query-invalidation";
import { pageHead } from "@/seo/page-head";
import appCss from "@/styles/index.css?url";
import { BackgroundSync } from "@/sync/background-sync";
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

const SITE_DESCRIPTION =
  "Color pixel art by number, free in your browser. Pick an artwork or turn a photo into a pixel coloring board.";

const websiteJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  description: SITE_DESCRIPTION,
  name: "Colorwork",
  url: `${import.meta.env.VITE_SITE_URL}/`,
});

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootRoute,
  head: () => {
    const page = pageHead({ description: SITE_DESCRIPTION, path: "/", title: "Pixel Coloring by Number - Colorwork" });

    return {
      links: [
        { as: "font", crossOrigin: "anonymous", href: pixelifySans400, rel: "preload", type: "font/woff2" },
        { as: "font", crossOrigin: "anonymous", href: pixelifySans600, rel: "preload", type: "font/woff2" },
        { href: appCss, rel: "stylesheet" },
        { href: "/favicon-96x96.png", rel: "icon", sizes: "96x96", type: "image/png" },
        { href: "/favicon.svg", rel: "icon", type: "image/svg+xml" },
        { href: "/favicon.ico", rel: "shortcut icon" },
        { href: "/apple-touch-icon.png", rel: "apple-touch-icon", sizes: "180x180" },
        { href: "/site.webmanifest", rel: "manifest" },
      ],
      meta: [
        { charSet: "utf-8" },
        { content: "width=device-width, initial-scale=1.0", name: "viewport" },
        { content: "Colorwork", name: "application-name" },
        { content: "index, follow, max-image-preview:large", name: "robots" },
        { content: "#0d0c0a", name: "theme-color" },
        { content: "en_US", property: "og:locale" },
        { content: "Colorwork", property: "og:site_name" },
        { content: "website", property: "og:type" },
        { content: "image/png", property: "og:image:type" },
        { content: "1200", property: "og:image:width" },
        { content: "630", property: "og:image:height" },
        { content: "summary_large_image", name: "twitter:card" },
        { content: "Colorwork", name: "apple-mobile-web-app-title" },
        ...page.meta,
      ],
      scripts: [{ children: websiteJsonLd, type: "application/ld+json" }],
    };
  },
  notFoundComponent: NotFoundPage,
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <AppErrorBoundary>{children}</AppErrorBoundary>
        <Scripts />
      </body>
    </html>
  );
}

function RootRoute() {
  useServiceWorkerUpdates();

  useEffect(() => {
    initializeAnalytics();
  }, []);

  return (
    <>
      <ProgressQueryInvalidation />
      <BackgroundSync />
      <Outlet />
      <Toaster />
    </>
  );
}
