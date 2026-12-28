import { useState } from "react";
import { AccountDialog } from "@/components/account/account-dialog";
import { SignInCode } from "@/components/account/sign-in-code";
import { SignInOptions } from "@/components/account/sign-in-options";
import type { Ref } from "react";

interface SignInDialogProps {
  callbackError?: string;
  onClose: () => void;
  onSignedIn: () => void;
  ref: Ref<HTMLDialogElement>;
}

export function SignInDialog({ callbackError, onClose, onSignedIn, ref }: SignInDialogProps) {
  const [codeEmail, setCodeEmail] = useState<string>();

  return (
    <AccountDialog onClose={onClose} ref={ref} title={codeEmail ? "Check your email" : "Sign in"}>
      {codeEmail ? (
        <SignInCode email={codeEmail} onChangeEmail={() => setCodeEmail(undefined)} onSignedIn={onSignedIn} />
      ) : (
        <SignInOptions callbackError={callbackError} onCodeSent={setCodeEmail} />
      )}
    </AccountDialog>
  );
}
