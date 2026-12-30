import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { trackSignInOpened } from "@/analytics/posthog";
import { AccountDetailsDialog } from "@/components/account/account-details-dialog";
import { SignInDialog } from "@/components/account/sign-in-dialog";
import { authClient } from "@/lib/auth-client";
import { clearRememberedUser } from "@/lib/remembered-user";
import { syncQueryOptions } from "@/query/sync-queries";
import { loadSyncedAccountId } from "@/sync/synced-account";

export function AccountStatus() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data: session, error, isPending } = authClient.useSession();
  const [syncedAccountId] = useState(loadSyncedAccountId);

  const userId = session?.user.id;
  const sync = useQuery({ ...syncQueryOptions(userId), enabled: false });
  const [callbackError, setCallbackError] = useState<string>();

  const email = session?.user.email;
  const syncFailed = sync.errorUpdatedAt > sync.dataUpdatedAt;
  const isFirstSync = !sync.data && syncedAccountId !== userId;
  const activeLabel = isFirstSync ? "Syncing to" : "Progress syncs to";
  const syncLabel = syncFailed ? "Couldn't sync to" : activeLabel;
  const sessionUnknown = !session && (isPending || error !== null);

  // A failed Google or Discord sign-in returns here with the reason in the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("error");
    if (!code) {
      return;
    }

    url.searchParams.delete("error");
    url.searchParams.delete("error_description");
    window.history.replaceState(window.history.state, "", url);

    if (code !== "access_denied") {
      setCallbackError(code);
      dialogRef.current?.showModal();
    }
  }, []);

  function openDialog() {
    if (!email) {
      trackSignInOpened();
    }

    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function finishSignOut() {
    clearRememberedUser();
    closeDialog();
  }

  return (
    <>
      <div className="mt-2 flex min-w-0 items-center gap-1 text-muted-foreground text-xs">
        <p className="shrink-0">{email ? syncLabel : "Saved in this browser."}</p>
        <button
          aria-haspopup="dialog"
          aria-label={email ? `Account, ${email}` : undefined}
          className={`-my-3.5 inline-flex min-h-11 min-w-0 cursor-pointer items-center rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${email ? "text-foreground" : ""} ${sessionUnknown ? "invisible" : ""}`}
          onClick={openDialog}
          type="button"
        >
          <span className="truncate py-1">{email ?? "Sign in to paint on any device"}</span>
        </button>
      </div>
      {email ? (
        <AccountDetailsDialog email={email} onDone={finishSignOut} ref={dialogRef} />
      ) : (
        <SignInDialog
          callbackError={callbackError}
          onClose={() => setCallbackError(undefined)}
          onSignedIn={closeDialog}
          ref={dialogRef}
        />
      )}
    </>
  );
}
