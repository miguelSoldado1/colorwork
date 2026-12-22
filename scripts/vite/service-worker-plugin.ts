import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { generateSW } from "workbox-build";
import type { Plugin } from "vite";

const SHELL_FILE = "_shell.html";
const HASHED_ASSET = /^assets\//;
const RENDER_TIMESTAMP = /\bu:\d+/g;

declare const caches: { match: (request: Request, options: { ignoreVary: boolean }) => Promise<Response | undefined> };

export function serviceWorkerPlugin() {
  return {
    apply: "build",
    buildApp: {
      async handler(builder) {
        const outDir = resolve(builder.config.root, builder.environments.client.config.build.outDir);

        // Start writes the render time into the shell. Leave it out of the hash, or every deploy shows the update toast.
        const shell = await readFile(resolve(outDir, SHELL_FILE), "utf8");
        const shellRevision = createHash("md5").update(shell.replace(RENDER_TIMESTAMP, "")).digest("hex");

        await generateSW({
          dontCacheBustURLsMatching: HASHED_ASSET,
          globDirectory: outDir,
          globIgnores: ["og/**", "social-preview.png"],
          globPatterns: ["**/*.{css,ico,js,png,svg,webmanifest,woff2}", SHELL_FILE],
          inlineWorkboxRuntime: true,
          manifestTransforms: [
            (entries) => ({
              manifest: entries.map((entry) =>
                entry.url === SHELL_FILE ? { ...entry, revision: shellRevision } : entry
              ),
            }),
          ],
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
      },
      order: "post",
    },
    enforce: "post",
    name: "service-worker",
  } satisfies Plugin;
}
