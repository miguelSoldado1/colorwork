import { isDebugMode } from "./debug-mode";

export function logSync(message: string) {
  if (isDebugMode) {
    console.debug(`[sync] ${message}`);
  }
}
