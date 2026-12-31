import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "@/env.server";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/schema";
import { sendSignInCode } from "@/lib/send-sign-in-code.server";
import { tryCatch } from "@/lib/try-catch";

// Call this once per request. It holds a database client, which Workers can't share between requests.
export function getAuth() {
  const { BETTER_AUTH_SECRET, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;

  if (!(BETTER_AUTH_SECRET && DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET)) {
    throw new Error("Set BETTER_AUTH_SECRET and the Discord and Google client variables to use sign-in");
  }

  return betterAuth({
    account: {
      encryptOAuthTokens: true,
      updateAccountOnSignIn: false,
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    baseURL: import.meta.env.VITE_SITE_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { account, session, user, verification } }),
    // Keep only what sign-in needs. Google's ID token also contains the person's name and picture.
    databaseHooks: {
      account: {
        create: { before: async () => ({ data: { accessToken: null, idToken: null, refreshToken: null } }) },
      },
      user: {
        create: { before: async () => ({ data: { image: null, name: "" } }) },
      },
    },
    // The app doesn't use these, and they can save tokens and names.
    disabledPaths: ["/link-social", "/update-user"],
    onAPIError: { errorURL: "/" },
    plugins: [
      emailOTP({
        sendVerificationOTP: async ({ email, otp, type }, context) => {
          if (type !== "sign-in") {
            return;
          }

          const { error } = await tryCatch(sendSignInCode({ code: otp, email }));
          if (error) {
            console.error(`Sign-in code failed: ${error.message}`);
            // Better Auth hides this error, so the status has to report it.
            context?.setStatus(502);
            throw error;
          }
        },
        storeOTP: "hashed",
      }),
      // Must stay the last plugin.
      tanstackStartCookies(),
    ],
    rateLimit: {
      customRules: { "/email-otp/send-verification-otp": { max: 5, window: 60 * 60 } },
      // By default this checks NODE_ENV, which Workers don't set.
      enabled: import.meta.env.PROD,
    },
    secret: BETTER_AUTH_SECRET,
    session: {
      cookieCache: { enabled: true, maxAge: 60 * 5 },
      expiresIn: 60 * 60 * 24 * 90,
      freshAge: 0,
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
    user: {
      additionalFields: {
        importLimit: { input: false, required: false, returned: false, type: "number" },
      },
      deleteUser: { enabled: true },
      // Otherwise, an account with someone else's unverified email blocks the real owner from signing in.
      validateUserInfo: ({ user: { emailVerified } }) => (emailVerified ? undefined : { error: "email_not_verified" }),
    },
  });
}
