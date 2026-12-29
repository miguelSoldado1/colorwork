import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { DEFAULT_IMPORT_LIMIT } from "./import-service";
import type { AuthContext } from "@/lib/auth-middleware";

// Every sync starts here, so this stays a single query to fit Hyperdrive's daily limit.
export async function getAccountSummaryService({ userId }: AuthContext) {
  const db = getDb();

  const account = await db.query.user.findFirst({
    columns: { id: true, importLimit: true },
    where: { id: userId },
    with: {
      completions: { columns: { artworkId: true, source: true } },
      imports: { columns: { deletedAt: true, id: true, name: true, updatedAt: true } },
      progress: {
        columns: { artworkId: true, attempt: true, puzzleSignature: true },
        extras: { paintedCellsHash: ({ paintedCells }) => sql<string>`encode(sha256(${paintedCells}), 'hex')` },
      },
      unlocks: { columns: { achievementId: true, unlockedAt: true } },
    },
  });
  if (!account) {
    throw new Error("This account no longer exists");
  }

  return { ...account, importLimit: account.importLimit ?? DEFAULT_IMPORT_LIMIT };
}
