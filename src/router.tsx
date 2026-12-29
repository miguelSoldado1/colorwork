import { onlineManager, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { AppErrorFallback } from "@/components/app/app-error-fallback";
import { routeTree } from "@/routeTree.gen";

export function getRouter() {
  // TanStack Query assumes it starts online, so it wouldn't sync on reconnect.
  if (navigator.onLine === false) {
    onlineManager.setOnline(false);
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: {
        networkMode: "always",
        retry: false,
      },
      queries: {
        networkMode: "always",
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
        retry: 1,
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });

  const router = createRouter({
    context: { queryClient },
    defaultErrorComponent: AppErrorFallback,
    routeTree,
  });

  setupRouterSsrQueryIntegration({ queryClient, router });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
