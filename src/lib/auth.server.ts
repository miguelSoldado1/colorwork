import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "@/env.server";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/schema";

// Call this once per request. It holds a database client, which Workers can't share between requests.
export function getAuth() {
  const { BETTER_AUTH_SECRET, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;

  if (!(BETTER_AUTH_SECRET && DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET)) {
    throw new Error("Set BETTER_AUTH_SECRET and the Discord and Google client variables to use sign-in");
  }

  return betterAuth({
    account: {
      encryptOAuthTokens: true,
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    baseURL: import.meta.env.VITE_SITE_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { account, session, user, verification } }),
    // Must stay the last plugin.
    plugins: [tanstackStartCookies()],
    secret: BETTER_AUTH_SECRET,
    session: {
      expiresIn: 60 * 60 * 24 * 90,
    },
    socialProviders: {
      discord: {
        clientId: DISCORD_CLIENT_ID,
        clientSecret: DISCORD_CLIENT_SECRET,
      },
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
      },
    },
  });
}
