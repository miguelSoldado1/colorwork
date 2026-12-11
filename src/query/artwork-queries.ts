import { queryOptions } from "@tanstack/react-query";
import { createPuzzleProgress } from "@/coloring/progress";
import { loadPuzzleProgress } from "@/coloring/progress-storage";
import { describeLevel } from "@/levels/describe-level";
import { findImportedPuzzle, loadImportedPuzzles } from "@/levels/imported-levels";
import { findLevel, LEVELS } from "@/levels/level-catalog";
import type { PuzzleDefinition } from "@/coloring/types";

export const artworkQueryKeys = {
  all: ["artworks"] as const,
  definition: (artworkId: string) => ["artworks", artworkId, "definition"] as const,
  descriptions: ["artworks", "descriptions"] as const,
  progress: (artworkId: string) => ["artworks", artworkId, "progress"] as const,
};

export function artworkDefinitionQueryOptions(artworkId: string) {
  const catalogPuzzle = findLevel(artworkId);

  return queryOptions({
    initialData: catalogPuzzle,
    queryFn: async () => catalogPuzzle ?? (await findImportedPuzzle(artworkId)) ?? null,
    queryKey: artworkQueryKeys.definition(artworkId),
  });
}

export function artworkDescriptionsQueryOptions() {
  return queryOptions({
    placeholderData: () => LEVELS.map((puzzle) => ({ ...describeLevel(puzzle, undefined, "catalog"), isNew: false })),
    queryFn: loadArtworkDescriptions,
    queryKey: artworkQueryKeys.descriptions,
  });
}

export function artworkProgressQueryOptions(puzzle: PuzzleDefinition) {
  return queryOptions({
    // The Canvas owns and mutates a clone, so this cached snapshot is intentionally route-scoped.
    gcTime: 0,
    queryFn: async () => (await loadPuzzleProgress(puzzle)) ?? createPuzzleProgress(puzzle),
    queryKey: artworkQueryKeys.progress(puzzle.id),
    staleTime: 0,
  });
}

export async function loadArtworkDescriptions() {
  const imports = (await loadImportedPuzzles()).filter(
    (puzzle) => !LEVELS.some((catalogPuzzle) => catalogPuzzle.id === puzzle.id)
  );

  const entries = [
    ...LEVELS.map((puzzle) => ({ puzzle, source: "catalog" as const })),
    ...imports.map((puzzle) => ({ puzzle, source: "imported" as const })),
  ];
  const progress = await Promise.all(entries.map((entry) => loadPuzzleProgress(entry.puzzle)));
  return entries.map((entry, index) => describeLevel(entry.puzzle, progress[index], entry.source));
}
