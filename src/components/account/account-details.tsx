import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import { AccountDialogFooter } from "@/components/account/account-dialog";
import { DeletionSummary } from "@/components/account/deletion-summary";
import { PrivacyLink } from "@/components/account/privacy-link";
import { CONFIRM_LAYER } from "@/components/levels/confirm-layer";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/ui/use-confirm-action";
import { authClient } from "@/lib/auth-client";
import { tryCatch } from "@/lib/try-catch";

interface AccountDetailsProps {
  email: string;
  onDone: () => void;
}

export function AccountDetails({ email, onDone }: AccountDetailsProps) {
  const warningId = useId();
  const signOut = useMutation({ mutationFn: () => authClient.signOut() });
  const { cancelProps, confirmationProps, confirming, confirmProps, failed, rootProps, triggerProps } =
    useConfirmAction({ onConfirm: () => authClient.deleteUser(), onDone });

  async function handleSignOut() {
    const { error } = await tryCatch(signOut.mutateAsync());
    if (!error) {
      onDone();
    }
  }

  return (
    <div className="grid text-sm *:col-start-1 *:row-start-1 *:min-w-0" {...rootProps}>
      <div className={`flex flex-col ${CONFIRM_LAYER}`} data-hidden={confirming}>
        <p className="text-muted-foreground">
          Signed in as
          <span className="wrap-break-word block text-foreground">{email}</span>
        </p>
        <Button
          className="mt-6 w-full text-base text-foreground!"
          disabled={signOut.isPending}
          onClick={handleSignOut}
          tabIndex={confirming ? -1 : undefined}
        >
          Sign out
        </Button>
        {signOut.isError ? (
          <p className="mt-2 text-destructive text-xs" role="alert">
            Couldn&apos;t sign you out. Try again.
          </p>
        ) : null}
        <Button
          className="mt-3 w-full text-base"
          tabIndex={confirming ? -1 : undefined}
          variant="destructiveGhost"
          {...triggerProps}
        >
          Delete account
        </Button>
        <AccountDialogFooter className="mt-auto pt-4">
          <p>Syncs your progress, achievements, and up to five imports. Signing out keeps your work in this browser.</p>
          <PrivacyLink tabIndex={confirming ? -1 : undefined} />
        </AccountDialogFooter>
      </div>
      <div className={`flex flex-col ${CONFIRM_LAYER}`} data-hidden={!confirming} {...confirmationProps}>
        <div aria-hidden={!confirming} id={warningId}>
          <p>Delete your account?</p>
          <DeletionSummary />
        </div>
        <div className="mt-auto flex gap-2 pt-6 text-base">
          <Button className="flex-1" tabIndex={confirming ? undefined : -1} {...cancelProps}>
            Cancel
          </Button>
          <Button
            aria-describedby={warningId}
            className="flex-1 whitespace-nowrap"
            tabIndex={confirming ? undefined : -1}
            variant="destructive"
            {...confirmProps}
          >
            Yes, delete it
          </Button>
        </div>
        {failed ? (
          <p className="mt-2 text-destructive text-xs" role="alert">
            Couldn&apos;t delete your account. Try again.
          </p>
        ) : null}
      </div>
    </div>
  );
}
