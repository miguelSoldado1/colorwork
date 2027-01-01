import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { reconcileAchievements } from "@/achievements/process-achievements";
import { checkAndShowAchievementUnlocks } from "@/achievements/show-achievement-toast";
import {
  trackArtworkOpened,
  trackMissingArtworkOpened,
  trackProgressMilestones,
  trackPuzzleCompleted,
  trackPuzzleReset,
  trackPuzzleStarted,
} from "@/analytics/posthog";
import { followStoredProgress } from "@/coloring/follow-stored-progress";
import { clonePuzzleProgress, createProgressSummary } from "@/coloring/progress";
import {
  createProgressSaveController,
  indexedDbProgressRepository,
  type ProgressSaveStatus,
  restartPuzzleProgress,
} from "@/coloring/progress-storage";
import { ArtworkCredit } from "@/components/artwork/artwork-credit";
import { ArtworkLoadError, ArtworkLoading } from "@/components/board/artwork-load-state";
import { BoardOverview } from "@/components/board/board-overview";
import { BoardHeader, BoardHeading, BoardShell, BoardTitle, BoardTitleRow } from "@/components/board/board-shell";
import { ColoringBoard } from "@/components/board/coloring-board";
import { ControlsSheet } from "@/components/board/controls-sheet";
import { showDeletedArtworkToast } from "@/components/board/deleted-artwork-toast";
import { DownloadArtworkButton } from "@/components/board/download-artwork-button";
import { NEXT_ARTWORK_TOAST_ID, showNextArtworkToast } from "@/components/board/next-artwork-toast";
import { Palette } from "@/components/board/palette";
import { ProgressDisplay } from "@/components/board/progress-display";
import { RenameArtworkTitle } from "@/components/board/rename-artwork-title";
import { SaveStatus } from "@/components/board/save-status";
import { SelectedToolHint } from "@/components/board/selected-tool-hint";
import { StartOverPopover } from "@/components/board/start-over-popover";
import { ToolPicker } from "@/components/board/tool-picker";
import { DebugFillControl } from "@/components/debug/debug-fill-control";
import { PALETTE_SHORTCUTS, TOOL_SHORTCUTS, TOOLBAR_SHORTCUTS } from "@/keyboard/game-shortcuts";
import { useKeyboardShortcuts } from "@/keyboard/use-keyboard-shortcuts";
import { useSpaceHeld } from "@/keyboard/use-space-held";
import { renameImportedPuzzle } from "@/levels/imported-levels";
import { saveLastPaintedArtworkId } from "@/levels/last-painted-artwork";
import { findLevel } from "@/levels/level-catalog";
import { findNextArtwork } from "@/levels/next-artwork";
import {
  artworkDefinitionQueryOptions,
  artworkDescriptionsQueryOptions,
  artworkProgressQueryOptions,
} from "@/query/artwork-queries";
import { syncQueryKeys } from "@/query/sync-queries";
import { pageHead } from "@/seo/page-head";
import { useSyncResult } from "@/sync/use-sync-result";
import { loadUserPreferences, saveUserPreferences } from "@/user-preferences";
import type { QueryClient } from "@tanstack/react-query";
import type { PuzzleCompletionFact } from "@/achievements/process-achievements";
import type { ColoringBoardController } from "@/coloring/create-coloring-board";
import type { ColoringTool, ProgressSummary, PuzzleDefinition, PuzzleProgress } from "@/coloring/types";

export const Route = createFileRoute("/play/$levelId")({
  component: PlayRoute,
  head: ({ params }) => {
    const level = findLevel(params.levelId);
    return level ? pageHead(catalogPlayMetadata(level)) : { meta: [{ title: "Pixel Art - Colorwork" }] };
  },
  ssr: ({ params }) => params.status === "success" && findLevel(params.value.levelId) !== undefined,
});

function catalogPlayMetadata({ height, id, name, width }: PuzzleDefinition) {
  return {
    description: `Color ${name}, a ${width} by ${height} pixel art color-by-number puzzle, in your browser.`,
    path: `/play/${encodeURIComponent(id)}`,
    socialImage: { alt: `${name} pixel art`, path: `/og/${encodeURIComponent(id)}.png` },
    title: playTitle(name),
  };
}

function playTitle(name: string) {
  return `${name} Pixel Art - Colorwork`;
}

function PlayRoute() {
  const { levelId } = Route.useParams();
  const artworkQuery = useQuery(artworkDefinitionQueryOptions(levelId));
  const artworkMissing = artworkQuery.data === null;

  useEffect(() => {
    if (artworkMissing) {
      trackMissingArtworkOpened(levelId);
    }
  }, [artworkMissing, levelId]);

  async function retry() {
    await artworkQuery.refetch();
  }

  if (artworkQuery.isPending) {
    return <ArtworkLoading />;
  }

  if (artworkQuery.isError) {
    return <ArtworkLoadError detail="Your saved artwork couldn't be opened." onRetry={retry} />;
  }

  if (!artworkQuery.data) {
    return <Navigate replace to="/" />;
  }

  return <StoredColoringApp key={levelId} puzzle={artworkQuery.data} />;
}

function StoredColoringApp({ puzzle }: { puzzle: PuzzleDefinition }) {
  const progressQuery = useQuery(artworkProgressQueryOptions(puzzle));

  async function retry() {
    await progressQuery.refetch();
  }

  if (progressQuery.isPending || progressQuery.isFetching) {
    return (
      <BoardShell>
        <BoardHeader>
          <BoardHeading>
            <BoardTitleRow>
              <BoardTitle>{puzzle.name}</BoardTitle>
            </BoardTitleRow>
            <ArtworkCredit artist={puzzle.artist} />
          </BoardHeading>
        </BoardHeader>
        <div className="grid min-h-0 place-items-center text-muted-foreground text-sm" role="status">
          Loading artwork…
        </div>
      </BoardShell>
    );
  }
  if (progressQuery.isError) {
    return <ArtworkLoadError onRetry={retry} puzzle={puzzle} />;
  }

  return <ColoringApp initialProgress={progressQuery.data} puzzle={puzzle} />;
}

interface ColoringAppProps {
  initialProgress: PuzzleProgress;
  puzzle: PuzzleDefinition;
}

function ColoringApp({ initialProgress, puzzle }: ColoringAppProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const boardControllerRef = useRef<ColoringBoardController>(null);
  const overviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const routeLeftRef = useRef(false);
  const [artworkName, setArtworkName] = useState(puzzle.name);
  const [renaming, setRenaming] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ColoringTool>("pencil");
  const spaceHeld = useSpaceHeld();
  const [preferences, setPreferences] = useState(loadUserPreferences);
  const [highlightMissing, setHighlightMissing] = useState(false);
  // The Canvas controller mutates progress in place, so never hand it TanStack Query's cached value.
  const [progress, setProgress] = useState<PuzzleProgress>(() => clonePuzzleProgress(initialProgress));
  const [summary, setSummary] = useState(() => createProgressSummary(puzzle, progress));
  const [saveStatus, setSaveStatus] = useState<ProgressSaveStatus>("idle");
  const [progressSaver] = useState(() => createProgressSaveController({ onStatus: setSaveStatus, puzzle }));
  const [celebrateCompletion, setCelebrateCompletion] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const resettingRef = useRef(false);
  const latestSummaryRef = useRef(summary);
  const rememberedRef = useRef(false);
  // A repeated selection must still reach the board to cancel pending color advancement.
  const [colorSelection, setColorSelection] = useState(() => ({
    colorIndex: Math.max(
      0,
      summary.paintedByColor.findIndex((painted, colorIndex) => painted < summary.totalByColor[colorIndex])
    ),
  }));

  useEffect(() => {
    document.title = playTitle(artworkName);
  }, [artworkName]);

  const artworkSource = findLevel(puzzle.id) ? "catalog" : "imported";
  const totalCells = puzzle.width * puzzle.height;
  const activeTool = spaceHeld ? "pan" : selectedTool;

  useEffect(() => {
    trackArtworkOpened({ paintedCells: initialProgress.paintedCount, puzzle, source: artworkSource, totalCells });
  }, [artworkSource, initialProgress, puzzle, totalCells]);

  useEffect(() => progressSaver.connect(), [progressSaver]);

  function showSummaryWithoutCelebrating(nextSummary: ProgressSummary) {
    latestSummaryRef.current = nextSummary;
    if (isPuzzleComplete(nextSummary)) {
      setHighlightMissing(false);
    } else {
      setCelebrateCompletion(false);
      toast.dismiss(NEXT_ARTWORK_TOAST_ID);
    }
    setSummary(nextSummary);
  }

  const getFollowedProgress = useEffectEvent(() => (resettingRef.current ? undefined : progress));
  const showStoredProgress = useEffectEvent((storedProgress: PuzzleProgress) => {
    boardControllerRef.current?.replaceProgress(storedProgress);
    showSummaryWithoutCelebrating(createProgressSummary(puzzle, progress));
  });
  const saveBoardProgress = useEffectEvent(() => progressSaver.schedule(progress, true));

  useEffect(
    () =>
      followStoredProgress({
        getProgress: getFollowedProgress,
        puzzle,
        replaceProgress: showStoredProgress,
        repository: indexedDbProgressRepository,
        save: saveBoardProgress,
      }),
    [puzzle]
  );

  useEffect(() => {
    routeLeftRef.current = false;
    queryClient.invalidateQueries({ queryKey: syncQueryKeys.all }, { cancelRefetch: false });
    return () => {
      routeLeftRef.current = true;
      toast.dismiss(NEXT_ARTWORK_TOAST_ID);
      queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });
    };
  }, [queryClient]);

  const deletedElsewhere = useSyncResult()?.deletedIds.includes(puzzle.id);
  const leaveDeletedArtwork = useEffectEvent(async () => {
    showDeletedArtworkToast(artworkName);
    await progressSaver.discard();
    await navigate({ replace: true, to: "/" });
  });

  useEffect(() => {
    if (deletedElsewhere) {
      leaveDeletedArtwork();
    }
  }, [deletedElsewhere]);

  useEffect(() => {
    saveUserPreferences(preferences);
  }, [preferences]);

  const selectedColor = colorSelection.colorIndex;
  function setSelectedColor(colorIndex: number) {
    setColorSelection({ colorIndex });
  }

  function stepSelectedColor(step: number) {
    const colorCount = puzzle.palette.length;
    setSelectedColor((selectedColor + step + colorCount) % colorCount);
  }

  function toggleNumbers() {
    setPreferences((current) => ({ ...current, showNumbers: !current.showNumbers }));
  }

  function toggleGrid() {
    setPreferences((current) => ({ ...current, showGrid: !current.showGrid }));
  }

  function toggleMissingHighlight() {
    setHighlightMissing((highlighted) => !highlighted);
  }

  useKeyboardShortcuts([
    ...puzzle.palette.slice(0, 9).map((_color, colorIndex) => ({
      key: String(colorIndex + 1),
      onTrigger: () => setSelectedColor(colorIndex),
    })),
    { key: PALETTE_SHORTCUTS.previous, onTrigger: () => stepSelectedColor(-1) },
    { key: PALETTE_SHORTCUTS.next, onTrigger: () => stepSelectedColor(1) },
    { key: TOOL_SHORTCUTS.pencil, onTrigger: () => setSelectedTool("pencil") },
    { key: TOOL_SHORTCUTS.bucket, onTrigger: () => setSelectedTool("bucket") },
    { key: TOOL_SHORTCUTS.picker, onTrigger: () => setSelectedTool("picker") },
    { key: TOOL_SHORTCUTS["zoom-in"], onTrigger: () => setSelectedTool("zoom-in") },
    { key: TOOL_SHORTCUTS["zoom-out"], onTrigger: () => setSelectedTool("zoom-out") },
    { key: TOOL_SHORTCUTS.pan, onTrigger: () => setSelectedTool("pan") },
    { key: TOOLBAR_SHORTCUTS.grid, onTrigger: toggleGrid },
    { key: TOOLBAR_SHORTCUTS.numbers, onTrigger: toggleNumbers },
    { key: TOOLBAR_SHORTCUTS.missing, onTrigger: toggleMissingHighlight },
  ]);

  const complete = isPuzzleComplete(summary);

  function updateProgressSummary(nextSummary: ProgressSummary) {
    const nextComplete = isPuzzleComplete(nextSummary);
    const previous = latestSummaryRef.current;
    latestSummaryRef.current = nextSummary;

    if (previous.paintedCount === 0 && nextSummary.paintedCount > 0) {
      trackPuzzleStarted({ paintedCells: nextSummary.paintedCount, puzzle, source: artworkSource });
    }
    trackProgressMilestones({
      paintedCells: nextSummary.paintedCount,
      previousPaintedCells: previous.paintedCount,
      puzzle,
      source: artworkSource,
      totalCells,
    });

    const finishedColor = nextSummary.paintedByColor.some(
      (painted, colorIndex) =>
        painted === nextSummary.totalByColor[colorIndex] && previous.paintedByColor[colorIndex] < painted
    );

    if (nextComplete !== isPuzzleComplete(previous)) {
      if (nextComplete) {
        trackPuzzleCompleted(puzzle, artworkSource);
      } else {
        setCelebrateCompletion(false);
      }
    }

    if (finishedColor && !nextComplete) {
      navigator.vibrate?.(COLOR_FINISHED_VIBRATION);
    }

    setSummary(nextSummary);
  }

  function celebrate() {
    setHighlightMissing(false);
    setCelebrateCompletion(true);
    navigator.vibrate?.(PUZZLE_FINISHED_VIBRATION);
    showCompletionToasts();
  }

  async function showCompletionToasts() {
    await checkAndShowAchievementUnlocks(() =>
      reconcilePuzzleCompletionAchievements(queryClient, { artworkId: puzzle.id, source: artworkSource })
    );
    queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });

    const levels = await queryClient.fetchQuery({ ...artworkDescriptionsQueryOptions(), staleTime: 0 });
    const next = findNextArtwork(levels, puzzle.id);
    const boardStillComplete = isPuzzleComplete(latestSummaryRef.current) && !routeLeftRef.current;
    if (next && boardStillComplete) {
      showNextArtworkToast(next);
    }
  }

  function updateBoardProgress(nextSummary: ProgressSummary) {
    if (resettingRef.current) {
      return;
    }

    if (!rememberedRef.current) {
      rememberedRef.current = true;
      saveLastPaintedArtworkId(puzzle.id);
    }
    updateProgressSummary(nextSummary);
    progressSaver.schedule(progress, isPuzzleComplete(nextSummary));
  }

  function replaceDebugProgress(nextProgress: PuzzleProgress) {
    if (resettingRef.current) {
      return;
    }

    const filled = nextProgress.paintedCount >= totalCells;
    if (filled) {
      celebrate();
    }
    setProgress(nextProgress);
    progressSaver.schedule(nextProgress, filled);
  }

  async function renameArtwork(nextName: string) {
    await renameImportedPuzzle(puzzle.id, nextName);
    queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });
    setArtworkName(nextName);
    queryClient.setQueryData(artworkDescriptionsQueryOptions().queryKey, (levels) =>
      levels?.map((level) =>
        level.puzzle.id === puzzle.id ? { ...level, puzzle: { ...level.puzzle, name: nextName } } : level
      )
    );
  }

  async function resetBoard() {
    resettingRef.current = true;
    const paintedCellsBeforeReset = summary.paintedCount;

    try {
      await progressSaver.discard();
      const emptyProgress = await restartPuzzleProgress(puzzle);
      trackPuzzleReset({ paintedCellsBeforeReset, puzzle, source: artworkSource, surface: "board" });
      showSummaryWithoutCelebrating(createProgressSummary(puzzle, emptyProgress));
      setProgress(emptyProgress);
      setSelectedColor(0);
      setResetVersion((version) => version + 1);
      resettingRef.current = false;
      queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });
    } catch (error) {
      // Discard removes the pending snapshot; restore it if starting over fails.
      progressSaver.schedule(progress, true);
      resettingRef.current = false;
      throw error;
    }
  }

  return (
    <BoardShell>
      <BoardHeader>
        <BoardHeading>
          <BoardTitleRow>
            {artworkSource === "imported" ? (
              <RenameArtworkTitle
                editing={renaming}
                name={artworkName}
                onEditingChange={setRenaming}
                onRename={renameArtwork}
              />
            ) : (
              <BoardTitle>{artworkName}</BoardTitle>
            )}
            <div className={renaming ? "hidden" : undefined}>
              <SaveStatus status={saveStatus} />
            </div>
          </BoardTitleRow>
          <ArtworkCredit artist={puzzle.artist} />
        </BoardHeading>
        <div className={`${renaming ? "hidden lg:flex" : "flex"} min-h-11 shrink-0 items-center gap-2 sm:gap-4`}>
          {import.meta.env.VITE_DEBUG ? (
            <DebugFillControl
              key={`${puzzle.id}-${resetVersion}`}
              onProgress={replaceDebugProgress}
              onSummary={updateProgressSummary}
              progress={progress}
              puzzle={puzzle}
            />
          ) : null}
          <div className="flex items-center gap-2">
            {artworkSource === "imported" ? (
              <div className="hidden sm:block">
                <DownloadArtworkButton complete={complete} name={artworkName} puzzle={puzzle} />
              </div>
            ) : null}
            <StartOverPopover onStartOver={resetBoard} painted={summary.paintedCount > 0} />
          </div>
          <div aria-hidden className="h-6 w-px shrink-0 self-center bg-border" />
          <div className="w-20 sm:w-56">
            <ProgressDisplay summary={summary} />
          </div>
        </div>
      </BoardHeader>

      <div className="flex min-h-0 min-w-0 flex-col gap-3 sm:flex-row sm:gap-4">
        <div className="flex min-w-0 flex-col gap-1.5 sm:contents">
          <aside className="scrollbar-none min-h-0 w-full min-w-0 self-start overflow-x-auto overscroll-contain rounded-xl border border-border bg-card/80 p-2 sm:max-h-full sm:w-auto sm:shrink-0 sm:self-center sm:overflow-y-auto">
            <ToolPicker
              gridVisible={preferences.showGrid}
              highlightMissing={highlightMissing}
              numbersVisible={preferences.showNumbers}
              onSelect={setSelectedTool}
              onToggleGrid={toggleGrid}
              onToggleMissing={toggleMissingHighlight}
              onToggleNumbers={toggleNumbers}
              selectedTool={activeTool}
            />
          </aside>
          <div className="hidden max-sm:pointer-coarse:block">
            <SelectedToolHint tool={activeTool} />
          </div>
        </div>

        {/* The page shell clips viewport overflow; this stays visible so Safari does not crop the burst. */}
        <section className="min-h-0 min-w-0 flex-1 overflow-visible">
          <ColoringBoard
            celebrateCompletion={celebrateCompletion}
            colorSelection={colorSelection}
            controllerRef={boardControllerRef}
            highlightMissing={highlightMissing}
            onCelebrate={celebrate}
            onProgress={updateBoardProgress}
            onSelectColor={setSelectedColor}
            overviewCanvasRef={overviewCanvasRef}
            progress={progress}
            puzzle={puzzle}
            showGrid={preferences.showGrid}
            showNumbers={preferences.showNumbers}
            tool={activeTool}
          />
        </section>
      </div>

      <aside className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card/80 p-2.5 sm:gap-5 sm:p-3">
        <BoardOverview
          canvasRef={overviewCanvasRef}
          celebrateCompletion={celebrateCompletion}
          puzzleHeight={puzzle.height}
          puzzleWidth={puzzle.width}
        />
        {artworkSource === "imported" ? (
          <div className="shrink-0 sm:hidden">
            <DownloadArtworkButton complete={complete} name={artworkName} puzzle={puzzle} />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <Palette
            complete={complete}
            onSelect={setSelectedColor}
            puzzle={puzzle}
            selectedColor={selectedColor}
            summary={summary}
          />
        </div>
        <div className="hidden shrink-0 sm:pointer-coarse:block">
          <SelectedToolHint tool={activeTool} />
        </div>
        <div className="pointer-coarse:hidden shrink-0">
          <ControlsSheet colorCount={puzzle.palette.length} />
        </div>
      </aside>
    </BoardShell>
  );
}

const COLOR_FINISHED_VIBRATION = 20;
const PUZZLE_FINISHED_VIBRATION = [40, 120, 30, 100, 25, 130, 20, 170, 15, 220, 15];

function isPuzzleComplete(summary: ProgressSummary) {
  return summary.paintedCount >= summary.totalPixels;
}

async function reconcilePuzzleCompletionAchievements(queryClient: QueryClient, completion: PuzzleCompletionFact) {
  const levels = await queryClient.fetchQuery({
    ...artworkDescriptionsQueryOptions(),
    staleTime: 0,
  });
  const completedPuzzles = levels
    .filter((level) => level.finished)
    .map((level) => ({ artworkId: level.puzzle.id, source: level.source }));

  const { newlyUnlocked } = await reconcileAchievements([...completedPuzzles, completion]);
  return newlyUnlocked;
}
