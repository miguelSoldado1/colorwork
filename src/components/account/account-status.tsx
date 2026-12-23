import { useEffect, useRef, useState } from "react";
import { AccountDetails } from "@/components/account/account-details";
import { AccountDialog } from "@/components/account/account-dialog";
import { SignInOptions } from "@/components/account/sign-in-options";
import { authClient } from "@/lib/auth-client";

export function AccountStatus() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data: session, error, isPending } = authClient.useSession();
  const [callbackError, setCallbackError] = useState<string>();

  const email = session?.user.email;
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

  function closeDialog() {
    dialogRef.current?.close();
  }

  return (
    <>
      <div className="mt-2 flex min-w-0 items-center gap-1 text-muted-foreground text-xs">
        <p className="shrink-0">{email ? "Progress syncs to" : "Progress is saved in this browser."}</p>
        <button
          aria-haspopup="dialog"
          aria-label={email ? `Account, ${email}` : undefined}
          className={`-my-3.5 inline-flex min-h-11 min-w-0 cursor-pointer items-center rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${email ? "text-foreground" : ""} ${sessionUnknown ? "invisible" : ""}`}
          onClick={() => dialogRef.current?.showModal()}
          type="button"
        >
          <span className="truncate py-1">{email ?? "Sign in to sync"}</span>
        </button>
      </div>
      <AccountDialog
        onClose={() => setCallbackError(undefined)}
        ref={dialogRef}
        title={email ? "Signed in" : "Sign in"}
      >
        {email ? (
          <AccountDetails email={email} onDone={closeDialog} />
        ) : (
          <SignInOptions callbackError={callbackError} />
        )}
      </AccountDialog>
    </>
  );
}
