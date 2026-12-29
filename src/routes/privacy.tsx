import { createFileRoute } from "@tanstack/react-router";
import { AllArtworksLink } from "@/components/app/all-artworks-link";
import { pageHead } from "@/seo/page-head";

const POSTHOG_PRIVACY_URL = "https://posthog.com/privacy";

const metadata = {
  description: "What Colorwork keeps on your device, what it saves if you sign in, and what it sends for analytics.",
  path: "/privacy",
  title: "Privacy - Colorwork",
};

export const Route = createFileRoute("/privacy")({
  component: PrivacyRoute,
  head: () => pageHead(metadata),
});

function PrivacyRoute() {
  return (
    <main className="min-h-svh px-4 py-6 text-foreground sm:px-6 sm:py-10">
      <article className="mx-auto max-w-3xl">
        <header className="border-border border-b pb-6 sm:pb-8">
          <AllArtworksLink />
          <p className="mt-5 text-primary text-xs">Privacy</p>
          <h1 className="mt-1 max-w-xl font-semibold text-3xl leading-none sm:text-5xl">What Colorwork saves</h1>
          <p className="mt-5 max-w-2xl text-muted-foreground text-sm leading-6 sm:text-base">
            Your work stays in your browser unless you sign in. If you do, Colorwork also saves it on its server so you
            can pick it up on another device.
          </p>
          <p className="mt-3 text-muted-foreground text-xs">Last updated: December 29, 2026</p>
        </header>

        <section aria-labelledby="data-boundary-heading" className="py-7 sm:py-10">
          <h2 className="sr-only" id="data-boundary-heading">
            Where your data goes
          </h2>
          <div className="grid overflow-hidden rounded-xl border border-border sm:grid-cols-3">
            <DataBoundary detail="Artwork, progress, achievements, and board settings" label="Kept on this device" />
            <DataBoundary detail="Your email, progress, achievements, and some imports" label="Saved if you sign in" />
            <DataBoundary detail="Cookieless events about how you use Colorwork" label="Sent to PostHog" />
          </div>
        </section>

        <div className="grid gap-8 border-border border-t py-8 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-12 sm:py-10">
          <h2 className="font-semibold text-lg">Data on your device</h2>
          <div className="space-y-5 text-muted-foreground text-sm leading-6">
            <p>
              Your progress, imported artworks, finished artworks, and achievements are saved in your browser. An
              imported artwork is saved as its name, size, palette, and converted pixels. The original image is never
              uploaded.
            </p>
            <p>
              Your browser also remembers your settings, the artwork you painted last, and which account it last synced
              with.
            </p>
            <p>
              While you&apos;re signed in, it also remembers your email and account ID, so Colorwork works the same
              offline. It removes them when you sign out, or the next time you open Colorwork after your sign-in
              expires.
            </p>
          </div>
        </div>

        <div className="grid gap-8 border-border border-t py-8 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-12 sm:py-10">
          <h2 className="font-semibold text-lg">Your account</h2>
          <div className="space-y-5 text-muted-foreground text-sm leading-6">
            <p>
              You can sign in with Google, Discord, or a code sent to your email. Colorwork saves your email address
              and, for Google and Discord, the ID they use for your account. They may send your name and picture too,
              but Colorwork doesn't save those.
            </p>
            <p>
              While you're signed in, your progress, finished artworks, and achievements sync to your account. Imported
              artworks sync too, up to five. Each one is saved as its name, size, palette, and converted pixels. If you
              finish an import that isn't synced, your account still saves its ID, which comes from its name.
            </p>
            <p>
              Signing in sets cookies that keep you signed in for up to 90 days after your last visit. They contain your
              email and session details, and they aren't used for analytics. If you never sign in, Colorwork sets no
              cookies.
            </p>
            <p>
              Your account also keeps the IP address and browser details from each sign-in. Signing out deletes them for
              that browser. If you don't sign out, they stay until you delete your account.
            </p>
            <p>
              Your account data is stored with a database provider. If you ask for a sign-in code, the service that
              emails it gets your address. The company that hosts Colorwork keeps request logs for up to 7 days, and
              they include IP addresses even if you never sign in.
            </p>
          </div>
        </div>

        <div className="grid gap-8 border-border border-t py-8 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-12 sm:py-10">
          <h2 className="font-semibold text-lg">Delete your data</h2>
          <div className="space-y-5 text-muted-foreground text-sm leading-6">
            <p>
              Use "Start over" to delete the saved progress for one artwork, or delete an imported artwork from the
              artwork list to remove it from this device. If you're signed in, the next sync does the same in your
              account. After you delete a synced import, your account keeps its ID so it doesn't come back from another
              device.
            </p>
            <p>
              To delete your account, select your email in the artwork menu, then "Delete account". That deletes your
              email, your sign-in records, and everything you synced. Your work in this browser stays.
            </p>
            <p>
              To remove everything from this browser, including achievements and settings, clear Colorwork's site data.
              That doesn't delete your account.
            </p>
          </div>
        </div>

        <div className="grid gap-8 border-border border-y py-8 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-12 sm:py-10">
          <h2 className="font-semibold text-lg">Product analytics</h2>
          <div className="space-y-5 text-muted-foreground text-sm leading-6">
            <p>
              Colorwork sends PostHog events about the artworks you open and paint, what you import, the awards you
              earn, and the artist invitation. They include details like the grid size, the number of colors, and how
              much you've painted. An import's ID comes from its name, which defaults to the filename, so it can appear
              in events and page URLs.
            </p>
            <p>
              PostHog also records page views, page leaves, and crashes, along with your browser, operating system,
              device, and the site you came from. It doesn't use cookies. To count visitors, it turns your IP address
              and browser details into an ID that changes every day.
            </p>
            <p>PostHog never gets your email, or the image data, pixels, or colors of your imports.</p>
            <a
              className="inline-flex min-h-11 items-center text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              href={POSTHOG_PRIVACY_URL}
              rel="noreferrer"
              target="_blank"
            >
              PostHog's privacy policy
            </a>
          </div>
        </div>
      </article>
    </main>
  );
}

interface DataBoundaryProps {
  detail: string;
  label: string;
}

function DataBoundary({ detail, label }: DataBoundaryProps) {
  return (
    <div className="border-border border-t p-5 first:border-t-0 last:border-r-0 sm:border-t-0 sm:border-r sm:p-6">
      <p className="font-semibold text-base">{label}</p>
      <p className="mt-2 text-muted-foreground text-xs leading-5">{detail}</p>
    </div>
  );
}
