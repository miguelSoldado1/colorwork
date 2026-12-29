import { onlineManager } from "@tanstack/react-query";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { clearRememberedUser, loadRememberedUser, saveRememberedUser } from "@/lib/remembered-user";

export const authClient = createAuthClient({
  fetchOptions: { throw: true },
  plugins: [emailOTPClient()],
  sessionOptions: { refetchOnWindowFocus: false },
});

type Session = typeof authClient.$Infer.Session;
type SessionState = ReturnType<typeof authClient.useSession>;

if (typeof window !== "undefined") {
  rememberSignedInUser();
  recheckFailedSessionOnReturn();
}

function rememberSignedInUser() {
  const rememberedUser = loadRememberedUser();
  if (rememberedUser) {
    const { email, id } = rememberedUser;
    authClient.hydrateSession({ user: { email, id } } as Session);
  }

  authClient.$store.atoms.session.listen(({ data, error, isPending, isRefetching }: SessionState) => {
    const serverAnswered = !(isPending || isRefetching || error);
    if (!serverAnswered) {
      return;
    }

    onlineManager.setOnline(true);

    if (data) {
      const { session, user } = data;
      saveRememberedUser({ email: user.email, id: user.id, sessionExpiresAt: session.expiresAt.getTime() });
    } else {
      clearRememberedUser();
    }
  });
}

function recheckFailedSessionOnReturn() {
  document.addEventListener("visibilitychange", () => {
    const { error, refetch }: SessionState = authClient.$store.atoms.session.get();
    if (document.visibilityState === "visible" && error) {
      refetch();
    }
  });
}
