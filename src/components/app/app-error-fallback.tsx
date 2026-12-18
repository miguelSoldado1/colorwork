import { useEffect } from "react";
import { trackCrash } from "@/analytics/posthog";
import { Button } from "@/components/ui/button";

interface AppErrorFallbackProps {
  error: unknown;
}

export function AppErrorFallback({ error }: AppErrorFallbackProps) {
  useEffect(() => {
    trackCrash(error).catch(() => undefined);
  }, [error]);

  return (
    <main className="grid min-h-svh place-items-center bg-background p-6 text-foreground">
      <div className="max-w-md text-center">
        <h1 className="font-semibold text-2xl">Colorwork needs a refresh</h1>
        <p className="mt-3 text-muted-foreground text-sm">Colorwork hit an error. Your saved artwork is still here.</p>
        <Button className="mt-6" onClick={() => window.location.reload()} variant="primary">
          Reload Colorwork
        </Button>
        <a
          className="mx-auto mt-2 flex min-h-11 w-fit items-center rounded px-2 text-muted-foreground text-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
          href="/"
        >
          All artworks
        </a>
      </div>
    </main>
  );
}
