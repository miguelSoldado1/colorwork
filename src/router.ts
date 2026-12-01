import { createRouter } from "@tanstack/react-router";
import { AppErrorFallback } from "@/components/app/app-error-fallback";
import { routeTree } from "@/routeTree.gen";
import type { RouterHistory } from "@tanstack/react-router";

export function createAppRouter(history?: RouterHistory) {
  return createRouter({ defaultErrorComponent: AppErrorFallback, history, routeTree });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
