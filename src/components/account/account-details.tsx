import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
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
      <div className={CONFIRM_LAYER} data-hidden={confirming}>
        <p className="wrap-break-word text-muted-foreground">{email}</p>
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
        <button
          className="mt-2.5 -mb-3.5 inline-flex min-h-11 cursor-pointer items-center rounded-sm text-muted-foreground text-xs underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
          tabIndex={confirming ? -1 : undefined}
          type="button"
          {...triggerProps}
        >
          Delete account
        </button>
      </div>
      <div className={CONFIRM_LAYER} data-hidden={!confirming} {...confirmationProps}>
        <div aria-hidden={!confirming} id={warningId}>
          <p>Delete your account?</p>
          <p className="mt-1 text-balance text-muted-foreground">
            This removes your email and everything you synced. Your work in this browser stays.
          </p>
        </div>
        <div className="mt-6 flex gap-2 text-base">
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
