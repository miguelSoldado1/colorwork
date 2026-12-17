import { Link } from "@tanstack/react-router";
import { trackArtistInvitation } from "@/analytics/posthog";
import { SUBMISSION_HREF } from "@/artist-submission";

const FOOTER_LINK =
  "-my-3.5 inline-flex min-h-11 shrink-0 items-center rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

export function SiteFooter() {
  return (
    <footer className="flex flex-wrap items-center gap-x-2 gap-y-7 border-border border-t pt-4 text-muted-foreground text-xs">
      <a className={FOOTER_LINK} href={SUBMISSION_HREF} onClick={() => trackArtistInvitation("email_clicked")}>
        Submit art
      </a>
      <nav aria-label="Site" className="ml-auto flex items-center gap-x-2.5 sm:gap-x-5">
        <Link className={FOOTER_LINK} to="/achievements">
          Achievements
        </Link>
        <Link className={FOOTER_LINK} to="/photo-to-pixel-art">
          Photo to Pixel Art
        </Link>
        <Link className={FOOTER_LINK} to="/privacy">
          Privacy
        </Link>
      </nav>
    </footer>
  );
}
