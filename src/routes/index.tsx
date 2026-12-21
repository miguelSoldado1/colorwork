import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ResetProgressControl } from "@/components/debug/reset-progress-control";
import { ArtworkPreviewPanel } from "@/components/levels/artwork-preview-panel";
import { CatalogMenu } from "@/components/levels/catalog-menu";
import { ImportedMenu } from "@/components/levels/imported-menu";
import { LevelsMenuFrame, LevelsMenuLoadError, LevelsMenuLoading } from "@/components/levels/levels-menu-frame";
import { MobileArtworkAction } from "@/components/levels/mobile-artwork-action";
import { isDebugMode } from "@/debug/debug-mode";
import { loadLastPaintedArtworkId } from "@/levels/last-painted-artwork";
import { artworkDescriptionsQueryOptions } from "@/query/artwork-queries";
import { usePageMetadata } from "@/seo/use-page-metadata";
import type { LevelDescription } from "@/levels/describe-level";

export const Route = createFileRoute("/")({ component: IndexRoute });

const metadata = {
  description:
    "Color pixel art by number, free in your browser. Pick an artwork or turn a photo into a pixel coloring board.",
  path: "/",
  title: "Pixel Coloring by Number - Colorwork",
};

export const prerenderPages = [metadata];

function IndexRoute() {
  const levelsQuery = useQuery(artworkDescriptionsQueryOptions());
  const [previewId, setPreviewId] = useState<string>();
  const [lastPaintedId] = useState(loadLastPaintedArtworkId);
  usePageMetadata(metadata);

  async function retry() {
    await levelsQuery.refetch();
  }

  if (levelsQuery.isPending) {
    return <LevelsMenuLoading />;
  }
  if (levelsQuery.isError) {
    return <LevelsMenuLoadError onRetry={retry} />;
  }

  const pending = levelsQuery.isPlaceholderData;
  const selectedLevel = levelsQuery.data.find((level) => level.puzzle.id === previewId);
  const unfinished = levelsQuery.data.filter((level) => !level.finished);
  const defaultLevel =
    unfinished.find((level) => level.puzzle.id === lastPaintedId) ?? unfinished[0] ?? levelsQuery.data[0];
  const preview = pending ? undefined : (selectedLevel ?? defaultLevel);
  const catalog = levelsQuery.data.filter((level) => level.source === "catalog");
  const imported = levelsQuery.data.filter((level) => level.source === "imported");

  return (
    <LevelsMenuFrame summary={pending ? "Your local artwork collection" : summarizeCatalog(levelsQuery.data)}>
      {isDebugMode ? <ResetProgressControl /> : null}
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <CatalogMenu levels={catalog} onSelect={setPreviewId} pending={pending} selectedId={preview?.puzzle.id} />
          <ImportedMenu levels={imported} onSelect={setPreviewId} selectedId={preview?.puzzle.id} />
        </div>
        {preview ? <ArtworkPreviewPanel level={preview} /> : null}
      </div>
      {preview ? <MobileArtworkAction level={preview} /> : null}
    </LevelsMenuFrame>
  );
}

function summarizeCatalog(levels: readonly LevelDescription[]) {
  const finished = levels.filter((level) => level.finished).length;
  const imported = levels.filter((level) => level.source === "imported").length;
  const started = levels.filter((level) => level.started && !level.finished).length;
  const parts = [`${levels.length} ${levels.length === 1 ? "artwork" : "artworks"}`];

  if (imported > 0) {
    parts.push(`${imported} yours`);
  }

  if (started > 0) {
    parts.push(`${started} started`);
  }

  if (finished > 0) {
    parts.push(`${finished} finished`);
  }

  return parts.join(" · ");
}
