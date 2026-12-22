import { loadCatalog } from "./load-catalog.ts";
import { renderSocialImage } from "./social-image.ts";
import type { Plugin } from "vite";

export function socialImagesPlugin() {
  return {
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    async generateBundle() {
      for (const level of await loadCatalog()) {
        this.emitFile({ fileName: `og/${level.id}.png`, source: renderSocialImage(level), type: "asset" });
      }
    },
    name: "social-images",
  } satisfies Plugin;
}
