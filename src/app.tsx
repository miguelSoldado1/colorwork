import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { AppErrorBoundary } from "@/components/app/app-error-boundary";
import { ProgressQueryInvalidation } from "@/query/progress-query-invalidation";
import { queryClient } from "@/query/query-client";
import type { createAppRouter } from "@/router";

export function App({ router }: { router: ReturnType<typeof createAppRouter> }) {
  return (
    <StrictMode>
      <AppErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ProgressQueryInvalidation />
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AppErrorBoundary>
    </StrictMode>
  );
}
