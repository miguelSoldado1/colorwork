import { useQuery } from "@tanstack/react-query";
import { AccountDialogDivider } from "@/components/account/account-dialog";
import { artworkDescriptionsQueryOptions } from "@/query/artwork-queries";
import { useSyncResult } from "@/sync/use-sync-result";

export function DeletionSummary() {
  const { data: levels } = useQuery({ ...artworkDescriptionsQueryOptions(), placeholderData: undefined });
  const syncResult = useSyncResult();

  if (!(levels && syncResult) || syncResult.achievementCount === null) {
    return (
      <p className="mt-1 text-balance text-muted-foreground">
        This removes your email and all the progress, achievements, and imports you synced. Your work in this browser
        stays.
      </p>
    );
  }

  const { achievementCount, syncedImports } = syncResult;
  const syncedIds = new Set(syncedImports.map(({ id }) => id));
  const started = levels.filter(
    (level) => level.started && (level.source === "catalog" || syncedIds.has(level.puzzle.id))
  );

  return (
    <>
      <p className="text-muted-foreground">Your work in this browser stays.</p>
      <AccountDialogDivider className="mt-5 mb-4">This deletes</AccountDialogDivider>
      <dl className="grid gap-2">
        <SummaryRow label="Progress" value={`${started.length} ${started.length === 1 ? "artwork" : "artworks"}`} />
        <SummaryRow label="Achievements" value={achievementCount} />
        <SummaryRow label="Imports" value={syncedImports.length} />
      </dl>
    </>
  );
}

interface SummaryRowProps {
  label: string;
  value: number | string;
}

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
