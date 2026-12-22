import { env } from "@/env";

export const isDebugMode = import.meta.env.DEV && env.VITE_DEBUG !== undefined;
