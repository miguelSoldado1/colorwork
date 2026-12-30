import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import { AccountDialog, AccountDialogFooter, AccountDialogNote } from "@/components/account/account-dialog";
import { DeletionSummary } from "@/components/account/deletion-summary";
import { PrivacyLink } from "@/components/account/privacy-link";
import { CONFIRM_LAYER } from "@/components/levels/confirm-layer";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/ui/use-confirm-action";
import { authClient } from "@/lib/auth-client";
import { tryCatch } from "@/lib/try-catch";
import type { Ref } from "react";

interface AccountDetailsDialogProps {
  email: string;
  onDone: () => void;
  ref: Ref<HTMLDialogElement>;
}

export function AccountDetailsDialog({ email, onDone, ref }: AccountDetailsDialogProps) {
  const warningId = useId();
  const signOut = useMutation({ mutationFn: () => authClient.signOut() });
  const { cancelProps, confirmationProps, confirming, confirmProps, dismiss, failed, rootProps, triggerProps } =
    useConfirmAction({ onConfirm: () => authClient.deleteUser(), onDone });

  async function handleSignOut() {
    const { error } = await tryCatch(signOut.mutateAsync());
    if (!error) {
      onDone();
    }
  }

  return (
    <AccountDialog onClose={dismiss} ref={ref} title={confirming ? "Delete account?" : "Your account"}>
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
          <Button
            className="mt-3 w-full text-base"
            tabIndex={confirming ? -1 : undefined}
            variant="destructiveGhost"
            {...triggerProps}
          >
            Delete account
          </Button>
          <AccountDialogFooter className="mt-auto pt-4">
            <AccountDialogNote error={signOut.isError ? "Couldn't sign you out. Try again." : undefined}>
              Your progress, achievements, and up to five imports sync to this account. Signing out keeps your work in
              this browser.
            </AccountDialogNote>
            <PrivacyLink tabIndex={confirming ? -1 : undefined} />
          </AccountDialogFooter>
        </div>
        <div
          className={`flex flex-col ${CONFIRM_LAYER}`}
          data-hidden={!confirming}
          inert={!confirming}
          {...confirmationProps}
        >
          <div id={warningId}>
            <div className="text-muted-foreground">
              <AccountDialogNote error={failed ? "Couldn't delete your account. Try again." : undefined}>
                This removes your email.
              </AccountDialogNote>
            </div>
            <DeletionSummary />
            <p className="mt-5 text-balance text-muted-foreground">Everything in this browser stays.</p>
          </div>
          <div className="mt-auto flex gap-2 pt-6 text-base">
            <Button className="flex-1" {...cancelProps}>
              Cancel
            </Button>
            <Button
              aria-describedby={warningId}
              className="flex-1 whitespace-nowrap"
              variant="destructive"
              {...confirmProps}
            >
              Yes, delete it
            </Button>
          </div>
        </div>
      </div>
    </AccountDialog>
  );
}
