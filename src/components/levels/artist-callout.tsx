import { useState, useSyncExternalStore } from "react";
import { trackArtistEmailClicked, trackArtistInvitationDismissed } from "@/analytics/posthog";
import { ARTIST_CONTACT_EMAIL, SUBMISSION_HREF } from "@/artist-submission";
import Close from "@/assets/icons/close.svg?react";
import Pencil from "@/assets/icons/pencil.svg?react";

const STORAGE_KEY = "color-byte:artist-invitation-dismissed:v1";

function loadDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function saveDismissed() {
  try {
    localStorage.setItem(STORAGE_KEY, "true");
  } catch {
    // Without storage the invitation returns with the next menu visit.
  }
}

function subscribe() {
  return () => undefined;
}

export function ArtistCallout() {
  const dismissedBefore = useSyncExternalStore(subscribe, loadDismissed, () => true);
  const [dismissedNow, setDismissedNow] = useState(false);
  const dismissed = dismissedBefore || dismissedNow;

  function dismiss() {
    trackArtistInvitationDismissed();
    saveDismissed();
    setDismissedNow(true);
  }

  return (
    <aside
      aria-label="Invitation for pixel artists"
      // The closed negative margins cancel the gap in LevelsMenuFrame.
      className="artist-callout sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex min-w-0 items-start gap-4 rounded-lg border border-border bg-card/95 py-3.5 pr-4 pl-4 text-card-foreground backdrop-blur-sm data-closed:-mt-6 sm:items-center sm:gap-6 sm:pr-12 sm:pl-6 sm:data-closed:-mt-8 lg:bottom-6 lg:w-[calc(100%-23rem)]"
      data-closed={dismissed || undefined}
      inert={dismissed}
    >
      <span className="hidden size-12 shrink-0 place-items-center rounded-[3px] border border-border border-dashed text-muted-foreground sm:grid">
        <Pencil aria-hidden height={24} width={24} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col sm:contents">
        <p className="min-w-0 flex-1 text-pretty text-muted-foreground text-sm leading-snug">
          <span className="font-medium text-foreground">Pixel artist?</span> Your work could be in Colorwork, credited
          with a link back to you.
        </p>
        <a
          className="-mb-2.5 inline-flex min-h-11 shrink-0 items-center self-start rounded-sm text-foreground/80 text-xs underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 sm:my-0 sm:self-auto"
          href={SUBMISSION_HREF}
          onClick={() => trackArtistEmailClicked("callout")}
        >
          Email {ARTIST_CONTACT_EMAIL}
        </a>
      </div>
      <button
        aria-label="Dismiss artist invitation"
        className="group absolute right-1 bottom-0.5 grid size-11 cursor-pointer place-items-center text-muted-foreground outline-none sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2"
        onClick={dismiss}
        type="button"
      >
        <span className="grid size-7 place-items-center rounded-md transition-[background-color,color,transform] duration-150 ease-out group-hover:bg-foreground/6 group-hover:text-foreground group-focus-visible:outline-2 group-focus-visible:outline-ring group-focus-visible:outline-offset-2 group-active:scale-[0.97]">
          <Close aria-hidden height={12} width={12} />
        </span>
      </button>
    </aside>
  );
}
