import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useId } from "react";
import discordLogo from "@/assets/providers/discord.svg";
import googleLogo from "@/assets/providers/google.png";
import { describeRequestError, requestSignInCode } from "@/components/account/request-sign-in-code";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { tryCatch } from "@/lib/try-catch";
import type { BetterFetchError } from "better-auth/client";
import type { SubmitEvent } from "react";

const PROVIDERS = [
  { id: "google", logo: googleLogo, name: "Google" },
  { id: "discord", logo: discordLogo, name: "Discord" },
] as const;

// Google sets the colors and logo, and requires its own font for any text inside the button, so the names sit outside.
// https://developers.google.com/identity/branding-guidelines
const PROVIDER_BUTTON =
  "grid size-11 cursor-pointer place-items-center rounded-md border border-[#8e918f] bg-[#131314] transition-[border-color,opacity] duration-200 ease-out hover:border-[#e3e3e3] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";

const CALLBACK_ERRORS = new Map([
  ["account_not_linked", "That email already has an account. Use the option you signed in with before."],
  ["email_not_found", "That account has no email address. Use another option."],
  ["email_not_verified", "That account's email isn't verified. Verify it, then try again."],
]);

type ProviderId = (typeof PROVIDERS)[number]["id"];

interface SignInOptionsProps {
  callbackError?: string;
  onCodeSent: (email: string) => void;
}

export function SignInOptions({ callbackError, onCodeSent }: SignInOptionsProps) {
  const emailId = useId();

  const signIn = useMutation<unknown, BetterFetchError, ProviderId>({
    mutationFn: (provider) => authClient.signIn.social({ callbackURL: "/", provider }),
  });

  const requestCode = useMutation<unknown, BetterFetchError, string>({ mutationFn: requestSignInCode });

  const { reset } = signIn;

  // The browser can restore this page as it was after pressing Back, with the buttons still disabled.
  useEffect(() => {
    window.addEventListener("pageshow", reset);

    return () => window.removeEventListener("pageshow", reset);
  }, [reset]);

  const busy = signIn.isPending || signIn.isSuccess || requestCode.isPending;
  const callbackMessage = callbackError
    ? (CALLBACK_ERRORS.get(callbackError) ?? "Sign-in didn't finish. Try again.")
    : undefined;
  const message = signIn.error ? describeProviderError(signIn.error) : callbackMessage;

  async function startSignIn(provider: ProviderId) {
    await tryCatch(signIn.mutateAsync(provider));
  }

  async function sendCode(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    const { error } = await tryCatch(requestCode.mutateAsync(email));
    if (!error) {
      onCodeSent(email);
    }
  }

  return (
    <>
      <p className="text-balance text-muted-foreground text-sm">Pick up the same board on any device.</p>
      {message ? (
        <p className="mt-4 text-balance text-destructive text-xs" role="alert">
          {message}
        </p>
      ) : null}
      <div className="mt-6 flex justify-center gap-8">
        {PROVIDERS.map(({ id, logo, name }) => (
          <div className="grid justify-items-center gap-2 text-sm" key={id}>
            <button
              aria-label={`Continue with ${name}`}
              className={PROVIDER_BUTTON}
              disabled={busy}
              onClick={() => startSignIn(id)}
              type="button"
            >
              <img alt="" className="size-5.5 object-contain" height={22} src={logo} width={22} />
            </button>
            <span aria-hidden>{name}</span>
          </div>
        ))}
      </div>
      <form className="mt-6 grid gap-2" onSubmit={sendCode}>
        <label
          className="mb-2 flex items-center gap-3 text-muted-foreground text-sm before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
          htmlFor={emailId}
        >
          Or use your email
        </label>
        <input
          autoComplete="email"
          autoFocus
          className="h-11 min-w-0 rounded-md border border-input bg-background px-3 text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25"
          id={emailId}
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        <Button className="text-foreground!" disabled={busy} type="submit">
          Continue
        </Button>
      </form>
      {requestCode.error ? (
        <p className="mt-3 text-balance text-destructive text-xs" role="alert">
          {describeRequestError(requestCode.error)}
        </p>
      ) : null}
      <div className="mt-6 text-muted-foreground text-xs">
        <p className="text-balance leading-4.5">
          Syncs your progress, achievements, and up to five imports. What you&apos;ve already painted here comes with
          you.
        </p>
        <p className="mt-2.5">
          <Link
            className="rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
            to="/privacy"
          >
            Privacy
          </Link>
        </p>
      </div>
    </>
  );
}

function describeProviderError({ status }: BetterFetchError) {
  if (status === 429) {
    return "Too many tries. Wait a moment, then try again.";
  }

  return "Couldn't reach sign-in. Check your connection and try again.";
}
