import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAuth } from "@/lib/auth.server";

export interface AuthContext {
  userId: string;
}

export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const session = await getAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session) {
    throw new Error("Sign in to sync your progress");
  }

  return next({ context: { userId: session.user.id } });
});
