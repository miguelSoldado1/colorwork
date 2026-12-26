import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { syncQueryOptions } from "@/query/sync-queries";

export function useSyncResult() {
  const { data: session } = authClient.useSession();
  const { data: syncResult } = useQuery({ ...syncQueryOptions(session?.user.id), enabled: false });
  return syncResult;
}
