import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ImportArtworkRow } from "@/components/levels/import-artwork-row";
import { INDEX_CARD, IndexColumnHeader, IndexRow } from "@/components/levels/index-row";
import { authClient } from "@/lib/auth-client";
import { syncQueryOptions } from "@/query/sync-queries";
import { loadSyncedAccountId } from "@/sync/synced-account";
import type { LevelDescription } from "@/levels/describe-level";

interface ImportedMenuProps {
  levels: readonly LevelDescription[];
  onSelect: (id: string) => void;
  selectedId: string | undefined;
}

export function ImportedMenu({ levels, onSelect, selectedId }: ImportedMenuProps) {
  const { data: session } = authClient.useSession();
  const [syncedAccountId] = useState(loadSyncedAccountId);

  const userId = session?.user.id;
  const { data: syncResult, errorUpdatedAt, isPaused } = useQuery({ ...syncQueryOptions(userId), enabled: false });

  const hasSyncedBefore = userId !== undefined && syncedAccountId === userId;
  const syncUnavailable = isPaused || errorUpdatedAt > 0;
  const syncsToAccount = Boolean(syncResult) || (hasSyncedBefore && !syncUnavailable);

  const syncedIds = new Set(syncResult?.syncedImports.map(({ id }) => id));
  const unsynced = syncResult ? levels.filter(({ puzzle }) => !syncedIds.has(puzzle.id)) : [];
  const listed = levels.filter((level) => !unsynced.includes(level));

  return (
    <div className={INDEX_CARD}>
      <IndexColumnHeader counted={levels.length > 0} label={syncsToAccount ? "Synced to your account" : "Yours"} />
      <ImportedList
        label={syncsToAccount ? "Artwork synced to your account" : "Your artwork"}
        levels={listed}
        onSelect={onSelect}
        selectedId={selectedId}
      />
      {unsynced.length > 0 ? (
        <>
          <div
            aria-hidden
            className="flex flex-wrap justify-between gap-x-4 bg-card/40 px-4 py-3 text-muted-foreground text-xs sm:px-6"
          >
            <span>Only in this browser</span>
            <span>Syncs up to {syncResult?.importLimit} imports</span>
          </div>
          <ImportedList
            label={`Artwork only in this browser. Your account syncs up to ${syncResult?.importLimit} imports.`}
            levels={unsynced}
            onSelect={onSelect}
            selectedId={selectedId}
          />
        </>
      ) : null}
      <ImportArtworkRow />
    </div>
  );
}

interface ImportedListProps extends ImportedMenuProps {
  label: string;
}

function ImportedList({ label, levels, onSelect, selectedId }: ImportedListProps) {
  if (levels.length === 0) {
    return null;
  }

  return (
    <ul aria-label={label} className="divide-y divide-border *:starting:opacity-0">
      {levels.map((level) => (
        <IndexRow key={level.puzzle.id} level={level} onSelect={onSelect} selected={level.puzzle.id === selectedId} />
      ))}
    </ul>
  );
}
