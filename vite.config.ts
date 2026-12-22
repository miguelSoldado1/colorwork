import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import svgr from "vite-plugin-svgr";
import { debugFillPlugin } from "./scripts/vite/debug-fill-plugin.ts";
import { loadCatalog } from "./scripts/vite/load-catalog.ts";
import { serviceWorkerPlugin } from "./scripts/vite/service-worker-plugin.ts";
import { resolveSiteUrl } from "./scripts/vite/site-url.ts";
import { sitemapPages } from "./scripts/vite/sitemap-pages.ts";
import { socialImagesPlugin } from "./scripts/vite/social-images-plugin.ts";
import { securityHeaders } from "./src/lib/security-headers.ts";

export default defineConfig(async ({ command, mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "VITE_");
  const debugFillEnabled = process.env.VITE_DEBUG !== undefined || fileEnv.VITE_DEBUG !== undefined;
  const siteUrl = resolveSiteUrl();
  const pages = command === "build" ? sitemapPages(await loadCatalog()) : [];

  return {
    define: {
      "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
    },
    plugins: [
      debugFillPlugin(debugFillEnabled),
      tanstackStart({
        pages,
        prerender: { enabled: true },
        sitemap: { host: siteUrl },
        spa: { maskPath: "/play/_shell" },
      }),
      nitro({
        routeRules: {
          "/**": { headers: securityHeaders },
        },
      }),
      svgr({ include: "**/*.svg?react" }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      socialImagesPlugin(),
      serviceWorkerPlugin(),
    ],
    resolve: {
      tsconfigPaths: true,
    },
  };
});
