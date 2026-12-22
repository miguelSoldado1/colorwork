# Colorwork

Colorwork is a browser-based pixel color-by-number game built with React, TypeScript, Vite, Tailwind CSS, and Canvas 2D. Choose one of the included artworks or import an image to turn it into a numbered coloring board.

## Getting started

Install dependencies and start the development server:

```sh
pnpm install
pnpm dev
```

Install the Playwright browser engines before running browser tests:

```sh
pnpm exec playwright install chromium firefox webkit
```

The artwork menu is available at `/`. Selecting an artwork opens its board at `/play/$levelId`.
Colorwork runs on TanStack Start on Cloudflare Workers, configured in `wrangler.jsonc`. Cloudflare builds and deploys it from the repo. Don't deploy from your machine, because a local build uses your `.env` values and `localhost` links. Production builds prerender the public pages and list them in `/sitemap.xml`. The sitemap, canonical links, social tags and sign-in use `SITE_URL`, which is set as a build variable in Cloudflare. `public/robots.txt` has the production domain written in, so edit it if the domain changes.
Sitemap `lastmod` dates live in `scripts/vite/sitemap-pages.ts`. Artwork pages use their `addedOn` date, or `2026-09-06` if they don't have one. Leave that baseline alone. Other pages are dated by hand, so update the date when you add a page or change one significantly. Adding or removing artwork counts as a change to the homepage. A page you forget to list gets the build date.
Public pages set their title, description, social tags and canonical URL in the route's `head`. The default social image is `/social-preview.png`. Built-in artwork pages get their own at `/og/<id>.png`, drawn at build time.

Artwork definitions and progress are stored locally in IndexedDB; imported images are processed in this browser and never uploaded. There is no account or cloud sync, so clearing this browser's storage removes local progress and imported artwork. Imported artwork can be deleted from its preview in the menu.

## Analytics

In production, Colorwork sends product events to PostHog when a player opens artwork, starts or completes a puzzle, imports custom artwork, or resets progress. It also sends page-view and page-leave events. PostHog is disabled in development and when either environment variable is missing:

```dotenv
VITE_POSTHOG_PROJECT_TOKEN=phc_your_project_token
VITE_POSTHOG_HOST=https://us.i.posthog.com
```

Product events never include imported image data, pixel data, color values, or per-cell events. An imported artwork's ID and board URL come from its name (which defaults to the image filename), so they can appear in events and page URLs. Import events send that ID so a board can be followed from import to completion, along with the source image dimensions, pixel scale, source color count capped at 257, and share of cells with no same-colored neighbor. Page events can include the URL and path, referring site, campaign parameters, browser, operating system, and device details. Configure PostHog for cookieless server-hash mode. Keep person profiles, autocapture, dead clicks, heatmaps, performance capture, session recording, surveys, and feature flags disabled.

## Database

Set `DATABASE_URL` and the local Hyperdrive variable in `.env` as described in `.env.example`. To use a local database instead of Supabase, run `createdb colorwork` and `pnpm db:push`.

The deployed Worker reaches Supabase through the `HYPERDRIVE` binding in `wrangler.jsonc`. Its Hyperdrive config uses Supabase's direct connection URL, not a pooler URL. Update that config when the Supabase password or host changes.

## Sign-in

[Better Auth](https://www.better-auth.com/docs) handles sign-in with Google and Discord.

1. Set `BETTER_AUTH_SECRET` in `.env` as described in `.env.example`.
2. In Google Cloud Console, create an OAuth client of type "Web application". Add `http://localhost:3000/api/auth/callback/google` and `https://www.playcolorwork.com/api/auth/callback/google` as redirect URIs.
3. In the Discord Developer Portal, create an application. Under OAuth2, add the same redirect URIs ending in `/discord` instead of `/google`.
4. Set the Google and Discord client IDs and secrets in `.env`.
5. Run `pnpm db:push` to create the tables.

For production, set the same five variables with `pnpm wrangler secret put <name>`. Use a different `BETTER_AUTH_SECRET` there.

## Playing

- Choose a numbered swatch, then use the pencil to paint matching cells. Incorrect colors are ignored.
- Drag the pencil to paint a continuous stroke.
- Use the bucket to fill a connected matching region inside the visible area.
- Use the pipette, or middle-click a cell, to select its target color.
- Use the zoom tools to zoom around the pointer and the hand tool to pan.
- Toggle the grid, cell numbers, or the highlight for missing cells from the tool rail.
- Click or drag the minimap to move around the board.

The menu also accepts PNG, JPG, and WebP images. The importer reduces the image to a configurable grid and palette before opening it as a new board.

## How it works

React owns the interface and summarized progress state. The coloring surface is an imperative Canvas controller that owns pixel rendering, camera state, pointer input, painting, and frame scheduling. Pixel data is stored in flat typed arrays rather than React state or individual DOM elements.

The main source areas are:

```text
src/
|-- coloring/    Canvas controller, image import, and progress logic
|-- components/  Interface grouped by feature
|-- levels/      Catalog, descriptions, previews, and imported levels
|-- lib/         Shared utilities
|-- puzzles/     Included artwork definitions
|-- query/       Artwork and progress queries
|-- routes/      Artwork menu and board routes
|-- storage/     IndexedDB schema and access
`-- styles/      Theme tokens and global styles
```

For the product and interaction rationale behind the implementation, see [Design notes](docs/design-notes.md). Coding agents and contributors should also follow [AGENTS.md](AGENTS.md).

## Development commands

```sh
pnpm dev           # Start the development server
pnpm test          # Run unit tests
pnpm test:watch    # Run unit tests in watch mode
pnpm test:browser  # Run Playwright tests (full Chromium + cross-browser smoke)
pnpm typecheck     # Check TypeScript
pnpm check         # Run repository checks
pnpm build         # Create a production build
pnpm preview       # Preview the production build
pnpm dev:cf        # Start the development server in the Workers runtime
pnpm db:generate   # Generate a migration from the schema
pnpm db:migrate    # Apply migrations to DATABASE_URL
pnpm db:push       # Push the schema without a migration (until real users sign in)
pnpm lab           # Compare image importers
```

Run only the Firefox and WebKit smoke projects with:

```sh
pnpm test:browser --project=firefox-smoke --project=webkit-smoke
```

Run the desktop and mobile Safari/WebKit smoke projects with:

```sh
pnpm test:browser --project=webkit-smoke --project=webkit-mobile-smoke
```

Set `VITE_DEBUG=1` to show a debug fill control in the development server or in a build. It can temporarily complete the current board and restore the preceding progress. Builds without `VITE_DEBUG` never include the control.
