import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import svgr from "vite-plugin-svgr";
import { debugFillPlugin } from "./scripts/vite/debug-fill-plugin.ts";
import { loadCatalog } from "./scripts/vite/load-catalog.ts";
import { serviceWorkerPlugin } from "./scripts/vite/service-worker-plugin.ts";
import { resolveSiteUrl } from "./scripts/vite/site-url.ts";
import { sitemapPages } from "./scripts/vite/sitemap-pages.ts";
import { socialImagesPlugin } from "./scripts/vite/social-images-plugin.ts";
import { staticHeadersPlugin } from "./scripts/vite/static-headers-plugin.ts";

export default defineConfig(async ({ command, isPreview, mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "VITE_");
  const debugFillEnabled = Boolean(fileEnv.VITE_DEBUG);
  const useCloudflareRuntime = command === "build" || isPreview || mode === "cloudflare";
  const siteUrl = resolveSiteUrl();

  if (!useCloudflareRuntime) {
    Object.assign(process.env, loadEnv(mode, process.cwd(), "DATABASE_URL"));
  }

  const pages = command === "build" ? sitemapPages(await loadCatalog()) : [];

  return {
    define: {
      "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
    },
    // Only Workers have this module. Without the exclusion, the dependency scan fails when `pnpm dev` runs on Node.
    optimizeDeps: { exclude: ["cloudflare:workers"] },
    plugins: [
      debugFillPlugin(debugFillEnabled),
      ...(useCloudflareRuntime ? [cloudflare({ viteEnvironment: { name: "ssr" } })] : []),
      tanstackStart({
        pages,
        prerender: { enabled: true },
        sitemap: { host: siteUrl },
        spa: { maskPath: "/play/_shell" },
      }),
      svgr({ include: "**/*.svg?react" }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      socialImagesPlugin(),
      staticHeadersPlugin(),
      serviceWorkerPlugin(),
    ],
    resolve: {
      tsconfigPaths: true,
    },
  };
});
