import { createEnv } from "@t3-oss/env-core";
import z from "zod";

export const env = createEnv({
  client: {
    VITE_DEBUG: z.string().optional(),
    VITE_POSTHOG_HOST: z.url().trim().optional(),
    VITE_POSTHOG_PROJECT_TOKEN: z.string().trim().optional(),
  },
  clientPrefix: "VITE_",
  emptyStringAsUndefined: true,
  // Name each variable. Passing all of import.meta.env would put every VITE_ build variable in the client bundle.
  runtimeEnv: {
    VITE_DEBUG: import.meta.env.VITE_DEBUG,
    VITE_POSTHOG_HOST: import.meta.env.VITE_POSTHOG_HOST,
    VITE_POSTHOG_PROJECT_TOKEN: import.meta.env.VITE_POSTHOG_PROJECT_TOKEN,
  },
});
