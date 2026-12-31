import { authClient } from "@/lib/auth-client";
import type { BetterFetchError } from "better-auth/client";

export function requestSignInCode(email: string) {
  return authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
}

export function describeRequestError({ status }: BetterFetchError) {
  if (status === 429) {
    return "Too many codes requested. Wait an hour, then try again.";
  }

  if (status === 400) {
    return "That email doesn't look right. Check it and try again.";
  }

  return "Couldn't send a code. Sign in another way, or try again later.";
}
