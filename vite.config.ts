import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import svgr from "vite-plugin-svgr";
import { debugFillPlugin } from "./scripts/vite/debug-fill-plugin.ts";
import { prerenderPlugin } from "./scripts/vite/prerender-plugin.ts";
import { resolveSiteUrl } from "./scripts/vite/site-url.ts";
import { sitemapPlugin } from "./scripts/vite/sitemap-plugin.ts";

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "VITE_");
  const debugFillEnabled = process.env.VITE_DEBUG !== undefined || fileEnv.VITE_DEBUG !== undefined;
  const siteUrl = resolveSiteUrl();

  return {
    define: {
      "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
    },
    plugins: [
      debugFillPlugin(debugFillEnabled),
      // '@tanstack/router-plugin' must come before '@vitejs/plugin-react'.
      tanstackRouter({ autoCodeSplitting: true, target: "react" }),
      svgr({ include: "**/*.svg?react" }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      sitemapPlugin({ siteUrl }),
      prerenderPlugin({ siteUrl }),
    ],
    resolve: {
      tsconfigPaths: true,
    },
  };
});
