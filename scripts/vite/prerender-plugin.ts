import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { generateSW } from "workbox-build";
import { renderSocialImage, type SocialImageArtwork } from "./social-image";
import type { Plugin } from "vite";

const SERVER_ENTRY = "src/entry-server.tsx";
const SERVER_OUT_DIR = "dist-ssr";
const SHELL_FILE = "_shell.html";
const ROOT_ELEMENT = '<div id="root"></div>';
const TITLE_ELEMENT = /<title>[^<]*<\/title>/;
const HASHED_ASSET = /^assets\//;

// The service worker global. Workbox serializes runtimeCaching functions into sw.js, so they cannot use module scope.
declare const caches: { match: (request: Request, options: { ignoreVary: boolean }) => Promise<Response | undefined> };

interface SocialImage {
  alt: string;
  path: string;
}

interface PrerenderedPage {
  description: string;
  path: string;
  socialImage?: SocialImage;
  title: string;
}

interface RenderPageHtmlOptions {
  appHtml: string;
  page: PrerenderedPage;
  siteUrl: string;
  template: string;
}

interface PrerenderPluginOptions {
  siteUrl: string;
}

interface ServerEntry {
  prerenderPages: () => Promise<(PrerenderedPage & { artwork?: SocialImageArtwork; html: string })[]>;
}

export function renderPageHtml({ appHtml, page, siteUrl, template }: RenderPageHtmlOptions) {
  const canonicalUrl = new URL(page.path, siteUrl).toString();
  let html = replaceOnce(template, ROOT_ELEMENT, `<div id="root">${appHtml}</div>`);
  html = replaceOnce(html, TITLE_ELEMENT, `<title>${escapeHtml(page.title)}</title>`);
  const socialImageTags = page.socialImage ? socialImageMetaTags(page.socialImage, siteUrl) : [];

  for (const [attribute, key, content] of [
    ["name", "description", page.description],
    ["property", "og:title", page.title],
    ["property", "og:description", page.description],
    ["property", "og:url", canonicalUrl],
    ["name", "twitter:title", page.title],
    ["name", "twitter:description", page.description],
    ...socialImageTags,
  ] as const) {
    html = replaceOnce(
      html,
      new RegExp(`<meta\\b[^>]*\\b${attribute}="${key}"[^>]*>`),
      `<meta content="${escapeHtml(content)}" ${attribute}="${key}">`
    );
  }

  return replaceOnce(html, "</head>", `  <link href="${escapeHtml(canonicalUrl)}" rel="canonical">\n  </head>`);
}

export function prerenderPlugin({ siteUrl }: PrerenderPluginOptions) {
  let root = "";
  let outDir = "";

  return {
    apply: (_, { command, isPreview }) => command === "build" || Boolean(isPreview),
    buildApp: {
      async handler(builder) {
        await builder.build(builder.environments.client);
        await builder.build(builder.environments.ssr);

        const serverDir = resolve(root, SERVER_OUT_DIR);
        try {
          const entry: ServerEntry = await import(pathToFileURL(resolve(serverDir, "entry-server.js")).href);
          const template = await readFile(resolve(outDir, "index.html"), "utf8");
          await writeFile(resolve(outDir, SHELL_FILE), template);

          await Promise.all(
            (await entry.prerenderPages()).map(async (page) => {
              const file = resolve(outDir, page.path === "/" ? "index.html" : `.${page.path}.html`);
              await mkdir(dirname(file), { recursive: true });
              if (page.artwork && page.socialImage) {
                const image = resolve(outDir, `.${page.socialImage.path}`);
                await mkdir(dirname(image), { recursive: true });
                await writeFile(image, renderSocialImage(page.artwork));
              }
              await writeFile(file, renderPageHtml({ appHtml: page.html, page, siteUrl, template }));
            })
          );

          await generateSW({
            dontCacheBustURLsMatching: HASHED_ASSET,
            globDirectory: outDir,
            globIgnores: ["og/**", "social-preview.png"],
            globPatterns: ["**/*.{css,ico,js,png,svg,webmanifest,woff2}", SHELL_FILE],
            inlineWorkboxRuntime: true,
            navigationPreload: true,
            runtimeCaching: [
              {
                handler: "NetworkOnly",
                options: { precacheFallback: { fallbackURL: `/${SHELL_FILE}` } },
                // biome-ignore lint/performance/useTopLevelRegex: Workbox serializes this function into sw.js, so it can't use module scope.
                urlPattern: ({ request, url }) => request.mode === "navigate" && !/\.\w+$/.test(url.pathname),
              },
              {
                // Serves chunks a waiting worker already cached to a newer page the old worker still controls. Module requests send Origin, so ignore Vary.
                handler: async ({ request }) => (await caches.match(request, { ignoreVary: true })) ?? fetch(request),
                urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/assets/"),
              },
            ],
            sourcemap: false,
            swDest: resolve(outDir, "sw.js"),
          });
        } finally {
          await rm(serverDir, { force: true, recursive: true });
        }
      },
      order: "post",
    },
    config: () => ({
      builder: {},
      environments: {
        ssr: {
          build: {
            outDir: SERVER_OUT_DIR,
            rollupOptions: { input: { "entry-server": SERVER_ENTRY } },
          },
        },
      },
    }),
    configResolved(config) {
      ({ root } = config);
      outDir = resolve(root, config.environments.client.build.outDir);
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const pathname = req.url?.split("?")[0] ?? "/";
        if (pathname !== "/" && !extname(pathname) && !existsSync(resolve(outDir, `.${pathname}.html`))) {
          req.url = `/${SHELL_FILE}`;
        }
        next();
      });
    },
    name: "prerender",
  } satisfies Plugin;
}

function socialImageMetaTags({ alt, path }: SocialImage, siteUrl: string) {
  const url = new URL(path, siteUrl).toString();
  return [
    ["property", "og:image", url],
    ["property", "og:image:alt", alt],
    ["name", "twitter:image", url],
    ["name", "twitter:image:alt", alt],
  ] as const;
}

function replaceOnce(html: string, pattern: string | RegExp, replacement: string) {
  const found = typeof pattern === "string" ? html.includes(pattern) : pattern.test(html);
  if (!found) {
    throw new Error(`[prerender] Could not find ${pattern} in index.html.`);
  }
  return html.replace(pattern, () => replacement);
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
