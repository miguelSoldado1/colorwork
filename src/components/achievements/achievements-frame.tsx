import { AllArtworksLink } from "@/components/app/all-artworks-link";
import type { ReactNode } from "react";

interface AchievementsFrameProps {
  children: ReactNode;
}

export function AchievementsFrame({ children }: AchievementsFrameProps) {
  return (
    <main className="min-h-svh px-4 py-6 text-foreground sm:px-6 sm:py-10">
      <article className="mx-auto flex max-w-3xl flex-col gap-6 sm:gap-8">
        <AllArtworksLink className="-mb-1" />
        {children}
      </article>
    </main>
  );
}
