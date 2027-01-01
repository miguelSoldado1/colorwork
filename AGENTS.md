# Colorwork contributor guidance

Read [docs/design-notes.md](docs/design-notes.md) before changing product behavior, board interactions, or the visual language. Only update it when behavior or visual language changes in a real way, not for small tweaks.

## Architecture

- React owns the surrounding interface and summarized progress state.
- `createColoringBoard` owns pixel rendering, camera state, pointer input, painting, progress mutation, and render scheduling.
- Do not add one DOM element, React component, or React state value per pixel.
- Keep puzzle definitions immutable and player progress mutable.
- Order puzzle palettes by descending target-pixel count, most-used color first. Remap `targetPixels` indices when reordering so the artwork stays unchanged.
- Store pixel data in flat typed arrays using row-major indexing: `y * width + x`.
- Keep Canvas-to-React communication to small callbacks carrying summarized state or a selected palette index.
- Stored progress reaches the menu through `describeLevel`. Components should not read the progress store or raw pixel arrays directly.
- Imported artwork belongs to the menu and opens through `/play/$levelId` like catalog artwork. Its definition and progress persist in IndexedDB, and only imported artwork can be deleted.

## React and TypeScript

- React Compiler is enabled. Do not add `useCallback`, `useMemo`, or `memo` unless profiling demonstrates a need.
- The `noJsxPropsBind` lint rule is intentionally disabled because React Compiler handles callback stabilization.
- Prefer inferred TypeScript types. Add explicit types at domain boundaries or where they prevent unwanted narrowing.
- Group components by feature under `src/components` and import files directly. Avoid barrel files.

## Interface

- Use the shadcn-style semantic Tailwind colors in `src/styles/index.css`. Reserve `canvas` for the coloring surface and `canvas-edge` for its outline.
- Do not use Tailwind's generic color palette for interface chrome without first adding an intentional semantic token. Ink computed against arbitrary puzzle swatches is the exception.
- Prefer hairline borders and tone steps over heavy shadows. The board Canvas is the only lifted surface.
- Draw interface icons on the 12 × 12 art-pixel grid described in `docs/design-notes.md` and render them only at 24 or 12 pixels.
- Preserve accessible labels, pressed states, focus states, and touch-friendly control sizes.
- Keep button labels unchanged while an action is pending. Use a separate indicator when the loading state needs to be visible.
- Keep the tool rail horizontally scrollable above the board on phones and vertical beside it from `sm` upward.
- Give overflowing grid and flex children `min-w-0` so they scroll instead of clipping at their min-content width.
- Prefer composable, shadcn-style subcomponents over prop-heavy shells.
- When changing layout or styles, check desktop and mobile views for overlaps and layout shifts.

## Canvas behavior

- Keep rendering crisp and device-pixel-ratio aware, with image smoothing disabled.
- Coalesce drawing with `requestAnimationFrame` and render only visible cells where practical.
- Update progress incrementally; do not rescan the full puzzle during painting.
- Stop pencil strokes at the Canvas boundary and never interpolate across an outside-pointer gap.
- Limit bucket fill to the visible cell rectangle captured when the fill starts.
- Keep middle-click color selection, cursor-centered fixed zoom steps, and panning as a separate tool.
- Numbers must remain independently toggleable and visible at every zoom when enabled. Floor their scale to whole pixels, never below 1.
- Keep the board guide and minimap target based on the shared `mutedTargetGray` tone curve.

## Server

- The app runs on TanStack Start on Cloudflare Workers. Static files skip the Worker, so `staticHeadersPlugin` writes their headers to `_headers`. Give each `src/server/functions/<domain>-functions.ts` one matching `src/server/services/<domain>-service.ts`, and add related operations to the existing pair.
- A server function only validates its input with Zod and calls the service. Logic goes in the service.
- Call server functions through `useServerFn(serverFn)` directly above `useQuery` or `useMutation`. Run mutations through `mutateAsync` wrapped in `tryCatch` inside explicit handlers.
- Only services and `getAuth()` call `getDb()` from `@/lib/db`, once per operation. On Workers it must create a new client on every call, because a Worker can't share a socket between requests. Keep the `pg` driver, because Cloudflare doesn't support Drizzle with postgres.js over Hyperdrive.
- On the server, call `getAuth()` from `@/lib/auth.server` once per request. In the browser, use `authClient` from `@/lib/auth-client`. Sign-in never uses passwords.
- Put app tables in `src/lib/db/schema.ts`, and keep `auth-schema.ts` for Better Auth's tables.
- Create tables with `pgTable.withRLS` and no policies. Supabase's public API can expose tables without RLS, and the app connects as the table owner, which bypasses RLS.
- For schema changes, run `pnpm db:generate`, read the SQL, then run `pnpm db:migrate`. Commit the migration with the schema, and run it before deploying code that needs it. The old code keeps running until the deploy finishes, so the migration has to work with it too. Never edit a migration that has already run on the real database.
- `db:migrate` and `db:push` act on whatever `DATABASE_URL` points to, which may be the real Supabase database. Only use `db:push` on a throwaway local database, because `db:migrate` fails on tables it didn't create.
- Give server-only files in `src/lib` a `.server.ts` suffix. Read `VITE_` variables through `@/env` and server variables through `@/env.server`. The exceptions are `VITE_SITE_URL`, which Vite defines at build time, and `VITE_DEBUG` in the play route, which is read directly so builds can drop the debug fill control.
- Use folder-style route files (`play/$levelId.tsx`). Set page metadata in the route's `head` with `pageHead`.

## Routes and menu data

- `/` is the artwork menu and `/play/$levelId` is the board. Redirect unknown ids home.
- `/photo-to-pixel-art` is the search landing page for importing. It shares the menu's import flow through `useImageImport`.
- `/`, `/achievements`, `/photo-to-pixel-art`, `/privacy` and catalog `/play` pages are prerendered at build time, so their first render can't read storage or the window. The server can't read imported artwork, so it sends only the app shell and the board renders in the browser.
- Keep artwork selection on the menu in client state; selecting a row must not change the URL.
- Always select an artwork when the catalog is nonempty. Do not add a no-selection state or close button to the preview.
- Use completed-cell counts in text. Percentages are allowed for proportional meters, and in text only when rounded down.
- Read the catalog once per mount and again after relevant storage changes, not once per render.

## Tests

- Add a test only if you can name the behavior it protects and a likely mistake it would catch. Drop tests that only helped you build the change.
- Work out expected results independently. Do not copy implementation logic into assertions or mocks.
- Test contracts, not internal structure. Use fast unit tests where they are enough, and browser tests for real interactions.
- Never delete or weaken a failing test to make the suite pass.

## Validation

Before handing off a change, run:

```sh
pnpm typecheck
pnpm check
pnpm build
```

Run the relevant unit tests for behavior you change. Do not run Playwright browser tests locally.
