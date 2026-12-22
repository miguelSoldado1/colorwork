import { runnerImport } from "vite";
import type { SocialImageArtwork } from "./social-image.ts";

export interface CatalogLevel extends SocialImageArtwork {
  addedOn?: string;
  id: string;
}

export async function loadCatalog() {
  const { module } = await runnerImport<{ LEVELS: readonly CatalogLevel[] }>("./src/levels/level-catalog.ts", {
    configFile: false,
    resolve: { tsconfigPaths: true },
  });

  return module.LEVELS;
}
