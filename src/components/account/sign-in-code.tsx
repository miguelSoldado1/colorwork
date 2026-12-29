import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AccountDialogFooter, AccountDialogNote } from "@/components/account/account-dialog";
import { CODE_LENGTH, CodeInput } from "@/components/account/code-input";
import { describeRequestError, requestSignInCode } from "@/components/account/request-sign-in-code";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { tryCatch } from "@/lib/try-catch";
import type { BetterFetchError } from "better-auth/client";
import type { SubmitEvent } from "react";

const RESEND_WAIT = 60_000;

const TEXT_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

interface SignInCodeProps {
  email: string;
  onChangeEmail: () => void;
  onSignedIn: () => void;
}

export function SignInCode({ email, onChangeEmail, onSignedIn }: SignInCodeProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [resendLocked, setResendLocked] = useState(true);

  const signIn = useMutation<unknown, BetterFetchError, string>({
    mutationFn: (otp) => authClient.signIn.emailOtp({ email, otp }),
  });

  const resend = useMutation<unknown, BetterFetchError>({ mutationFn: () => requestSignInCode(email) });

  useEffect(() => {
    if (!resendLocked) {
      return;
    }

    const timer = window.setTimeout(() => setResendLocked(false), RESEND_WAIT);

    return () => window.clearTimeout(timer);
  }, [resendLocked]);

  const pending = signIn.isPending || resend.isPending;
  const signInMessage = signIn.error ? describeSignInError(signIn.error) : undefined;
  const errorMessage = resend.error ? describeRequestError(resend.error) : signInMessage;

  const sentMessage = resend.isSuccess ? "We sent a new code. It can take a minute to arrive." : undefined;
  const statusMessage = signIn.isPending ? "Checking your code…" : sentMessage;

  async function signInWithCode(otp: string) {
    resend.reset();
    const { error } = await tryCatch<unknown, BetterFetchError>(signIn.mutateAsync(otp));
    if (error) {
      const codeRejected = error.status === 400 || error.status === 403;
      if (codeRejected) {
        setResendLocked(false);
      }

      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    onSignedIn();
  }

  function changeCode(nextCode: string) {
    setCode(nextCode);
    if (nextCode.length === CODE_LENGTH) {
      signInWithCode(nextCode);
    }
  }

  function submitForm(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    signInWithCode(code);
  }

  async function sendNewCode() {
    signIn.reset();
    setCode("");
    inputRef.current?.focus();
    const { error } = await tryCatch(resend.mutateAsync());
    if (!error) {
      setResendLocked(true);
    }
  }

  return (
    <>
      <p className="text-muted-foreground text-sm">
        Enter the 6-digit code we sent to
        <span className="wrap-break-word block text-foreground">{email}</span>
      </p>
      <form className="mt-6 grid gap-2" onSubmit={submitForm}>
        <CodeInput onChange={changeCode} ref={inputRef} value={code} />
        <Button className="text-foreground!" disabled={pending || code.length < CODE_LENGTH} type="submit">
          Sign in
        </Button>
      </form>
      <AccountDialogFooter className="mt-6">
        <AccountDialogNote error={errorMessage} status={statusMessage}>
          The code can take a minute to arrive. If it doesn&apos;t, check your spam folder or send a new one.
        </AccountDialogNote>
        <div className="-my-3.5 flex justify-center gap-6">
          <button className={TEXT_BUTTON} disabled={pending || resendLocked} onClick={sendNewCode} type="button">
            Send a new code
          </button>
          <button className={TEXT_BUTTON} disabled={pending} onClick={onChangeEmail} type="button">
            Use another email
          </button>
        </div>
      </AccountDialogFooter>
    </>
  );
}

function describeSignInError(error: BetterFetchError) {
  if (error.status === 429) {
    return "Too many tries. Wait a minute, then send a new code.";
  }

  if (error.status === 400 || error.status === 403) {
    return "That code didn't work. Check it or send a new one.";
  }

  return "Couldn't reach sign-in. Check your connection and try again.";
}
