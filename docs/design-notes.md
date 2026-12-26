# Colorwork design notes

These are the product and interaction decisions that are easy to lose when you only read the code. `AGENTS.md` has the short implementation rules. This file covers why things work the way they do, plus the versions we tried and dropped.

## Product shape

Colorwork has two main views, the artwork menu at `/` and the coloring board at `/play/$levelId`. An unknown artwork id redirects home. Other unknown paths get a text-only `noindex` not-found page that reassures the player their saved work is safe. We tried a paintable "404" board once and cut it because a dead end doesn't need a puzzle.

The interface stays near-colorless warm graphite so the artwork owns every saturated pixel. Muted sage is the only accent, reserved for selection, progress, and focus.

Completion text uses painted and total cell counts. The board header on phones shows a percentage rounded down, so `100%` shows only when every cell is painted. Progress bars can use percentages because they only show proportion.

### Icons

Interface icons in `src/assets/icons` are pixel art on a 12 × 12 grid. Each art pixel is a 2 × 2 square in the `24 × 24` viewBox, so every shape starts and ends on even coordinates. Lines are one art pixel thick, and the outer ring of art pixels stays empty. A symbol with a single centered line, like an arrow shaft, sits half an art pixel off center instead of leaving the grid.

Ten icons use odd coordinates: `brush`, `download`, `hand`, `link`, `unlink`, `reload`, `rotate`, `target`, `trash`, and `trophy`. We redrew the older ones on the grid and preferred the originals. Icons we draw ourselves follow the grid.

Icons render at 24 pixels in controls and 12 pixels beside small text. At other sizes, such as 18 or 22, art pixels land on uneven screen pixels. Every icon sets `shape-rendering="crispEdges"`, fills with `currentColor`, and is `aria-hidden` because its control carries the accessible name.

## Artwork menu

The menu pairs a dense table with `ArtworkPreviewPanel`. The table holds titles and progress; the panel holds the preview, grid size, and palette. Neither side repeats what the other shows better.

Selection lives in client state and never touches the URL. The menu opens on the unfinished artwork the player last painted, built-in or imported, so returning players land on "Keep painting" without hunting. Only painting counts. Opening a board to look around won't bump the piece actually in progress. If that artwork was finished or deleted, selection falls back to the first unfinished artwork. Something is always selected, so the preview column never needs an empty state or a close button.

Selecting a row and opening the board are separate controls. Each row has its own `Play` link carrying the artwork's name in visually hidden text so screen readers and search crawlers don't see a stack of identical "Play" links.

New catalog pieces get an `addedOn` date and show a `New` badge for a week, checked in the browser so a late deploy can't extend it. Painting any pixel clears the badge.

### Previews

A preview shows full color once finished, and the same muted target tone as the minimap before that. It never shows partial progress or cell numbers, and cell sizes floor to whole pixels to stay crisp.

The palette strip in the preview always shows true colors with no progress state because it describes what the piece contains. "See full artwork" is the one deliberate peek at an unfinished piece in color. It stays inside the preview and resets whenever selection changes.

### Account

Signing in only exists to sync progress, so the account lives in the menu line that says where progress is kept. There is no avatar or profile, and boards have no account controls. The sign-in link stays hidden until the session is known, so signed-in and offline players don't see it by mistake.

Google sets the colors and logo of its button and requires its own font for any text inside it, so the sign-in buttons show only a logo, with the name underneath in the pixel font. Google also needs to be at least as prominent as the other options, so every button uses its style.

Colorwork stores the player's email but not their name or picture. Deleting an account leaves the progress in the browser alone.

### Artist invitation

A sticky strip near the bottom of the menu invites pixel artists to email their work. It's styled like one more row of the artwork list so it reads as an empty slot in the collection. Earlier we tried a floating corner card (it cut through thumbnails) and a full-width strip (it looked like a cookie banner).

Because it's sticky rather than fixed, it settles under the footer at the bottom of the page instead of covering it. Dismissing it hides it for good in that browser, and "Submit art" in the footer opens the same email draft. The menu copy only promises credit and a link back; terms live in the prefilled email draft instead of cluttering the page.

## Importing artwork

Import starts from the menu, saves the puzzle to IndexedDB, and opens it through the normal board route. Menu components read progress through `describeLevel` and never touch storage or raw pixel arrays directly.

New imports default to about 10,000 cells. They used to start at the 65,536-cell limit, and most players never lowered it. Players who want more detail can still turn the grid up. With the aspect ratio locked, the grid stops at the artwork's native resolution so we don't split art pixels into identical cells.

Most imports are phone photos, but pixel art has to stay faithful to its pixels and palette. Pixel art opens at its native resolution, or a whole fraction of it near the cell budget, so each cell covers whole art pixels. Sources with up to 32 colors keep every color. For the rest, we merge colors that look nearly the same and suggest however many are left, because a fixed 16 was too many for simple pictures and too few for colorful ones. Suggestions stay between 8 and 24. Faint drawings lose their lines below that, and colorful photos gain little above it.

Each cell samples a block of source pixels rather than one. Sources with 256 colors or fewer take the block's most common color so pixel art never gains blended shades. Everything else averages the block. Palettes are chosen by how different colors look (in OKLab) instead of by raw RGB, which cut the average color error by about a third when reducing catalog pieces. We dropped point-sampling because picking one pixel per cell on a photo roughly doubled single-cell islands, the most tedious part to paint. The import lab at `import-lab/` lets us compare importers on gitignored fixtures in `import-lab/fixtures/`.

### Photo landing page

`/photo-to-pixel-art` exists for search traffic worded around pixels and photos, and shares the menu's import flow.

The hero is the real board running Boo with unsaved progress. On load, it paints itself partway in rough pencil strokes, most-used color first, then stops with the next color selected so visitors can paint the rest. Boo is small on purpose so each cell is big enough to read every stroke. Reduced motion jumps straight to the stopped state.

`/`, `/achievements`, `/photo-to-pixel-art`, `/privacy`, and catalog `/play` routes are prerendered at build time so crawlers and link previews get real HTML and head tags without JavaScript. Because Canvas can't draw at build time, the photo hero renders its first frame as an inline SVG underneath. The menu's first render lists the catalog without stored data, and progress counts, the preview, imported artwork and "New" badges appear once storage loads.

### Cropping

Cropping is optional. The import dialog shows the processed puzzle first, and "Adjust crop" opens the editor on demand.

The dialog holds one fixed size across both modes so toggling crop, wrapping palettes, or showing an error never resizes or shifts the modal. The frame stays fixed while the image moves behind it. Apply returns to the processed preview, Cancel throws away the staged crop, and Reset returns to the original shape at fitted scale. Changing the grid after cropping keeps the normalized center and zoom, then refits to the new aspect ratio.

### Speck cleanup

"Clean up specks" is a checkbox under the palette for photos and starts off. It gives cells almost halfway between two palette colors the color of their neighbors. On test photos, it cut single cells by about four fifths and kept faces sharp. Merging specks after quantization looked blotchy, and smoothing the photo first blurred detail and removed few specks. It stays off because a blind test was a tie. Portraits looked better with it, and food, flowers and landscapes looked better without it. Pixel art does not get it, because its single cells are drawn on purpose, like eyes, and cleanup erases them. A source with 256 colors or fewer counts as pixel art, so photos always get the checkbox.

We tried contrast and saturation sliders in an "Advanced" panel and removed them. Few players import photos, and a phone's photo editor already does both.

Presets set the crop shape: Original, 1:1, 4:3, 3:2 and 16:9. Rotate flips the current shape between landscape and portrait and is disabled on Original, since that shape is the picture's own. Portrait sources start in portrait. Changing shape or zoom keeps the player's cell density, so a tighter crop gives fewer cells at the same detail. Linked grid size fields keep the crop's shape instead of the source's. We skipped free-form edge handles because they fight the fixed frame and are fiddly on touch.

Pixel art crops snap to whole art pixels, with a whole number of art pixels per cell.

While dragging, the crop center snaps to the picture's center lines when it comes within a few screen pixels, and a hairline guide marks each snapped axis. Arrow keys and zoom do not snap.

### Names and downloads

Imported names are trimmed, fall back to "Custom puzzle" when empty, and cap at 60 characters. Older stored names over the limit stay untouched until edited.

Imported artwork gets a PNG download on both the board and the menu preview, disabled until the piece is finished so completion never shifts the layout. Built-in artwork has no download. Export scales by whole pixels toward a 1,024-pixel long side so small pixel art stays crisp outside Colorwork.

## Coloring board

`createColoringBoard` owns rendering, camera state, pointer input, painting, progress mutation, and frame scheduling. React only receives summarized updates. That boundary keeps large boards from creating a DOM node or React update per pixel.

An unpainted board shows the grayscale target at low opacity (`mutedTargetGray`, shared with the minimap) with a translucent wash over the selected color. The guide fades as the board fills so the last few unpainted cells stay easy to spot.

Numbers are off by default because they make a full board noisy. When turned on, they stay visible at every zoom level with their scale floored to whole pixels, never below 1, and fade as cells get tighter. Numbers and the missing-cell highlight are independent toggles.

Pencil strokes stop at the Canvas edge and never bridge a gap while the pointer is outside. Bucket fill only reaches cells inside the visible rectangle captured when the fill starts. The zoom tools use fixed steps centered on the cursor. Scroll and trackpad pinch zoom smoothly around the cursor instead of scrolling the page or zooming the browser. Pan is its own tool, and middle-click picks a cell's target color without painting or switching tools.

### Controls

`?` opens a controls card from the right end of the palette bar. We dropped a first-time tutorial because the board guide and selected-color wash already teach the loop. Putting `?` in the header made it look like an artwork action, and putting it under the tool rail pushed the last tool off an 800-pixel-tall window. Touch screens skip it since they rarely have a keyboard or hover. They name the selected tool and a one-line hint instead, under the tool rail on phones and in the palette bar on tablets.

Holding Space pans until release. Space used to paint alongside Enter, which turned into a trap depending on what had focus, so only Enter paints now. Keyboard tool changes and Space-pan wait for the active stroke to end before switching.

### Starting over

"Start over" clears progress from either the menu preview or the board header without opening a modal, since the artwork already on screen shows what will be cleared. Both surfaces share `useConfirmAction` while keeping their own layout and wording. Clearing progress is also the only way to repaint a finished piece; opening a finished board restores it completed.

### Syncing with a board open

An open board picks up painting from other devices and tabs without moving the camera, changing the tool or color, or celebrating. If the artwork was started over elsewhere, the board clears too.

If an imported artwork is deleted elsewhere, its open board returns to the menu with a short message.

### Syncing imported artwork

An account syncs five imports unless its limit is changed, starting with the oldest. The rest stay in the browser, and their menu preview says so. Deleting an import deletes it on every device and frees its slot for the next one. A delete wins over a rename or painting from another device.

### Renaming imported artwork

Imported artwork is renamed in place by clicking its title on the board. We tried a pencil icon button first and cut it because it duplicated the tool rail icon and ate into the title width on phones.

The title line stays 24 pixels tall across both states so editing never shifts the board below it. Renaming never changes the artwork id or rebuilds live Canvas state. A rename from another device shows the next time the board opens.

## Palette and completion

Painting the last missing cell of the active color advances to the next unfinished color 250 ms after the pointer lifts. Waiting for pointer lift stops a continuing stroke from accidentally painting the next color. Clicking any swatch manually cancels the pending switch. Opening saved progress selects the first unfinished color immediately.

Phones that support vibration give a short buzz when a color finishes, and a confetti-timed pattern when the board finishes. iOS stays silent because Safari has no vibration API.

Finished swatches dim so remaining colors stand out. Once every color is done, none of them dim.

Completion is the one colorful moment in the chrome. Confetti particles pull their colors from the artwork's palette and launch outward from the board edge so the finished artwork stays uncovered.

When a catalog board finishes, an "Up next" toast offers the next unfinished piece later in the catalog. It sits above any achievement toasts and has no timer, because a prompt that fades while someone admires the finished art is easy to miss. It closes when swiped away or when the player leaves the board.

## Achievements

Awards stay earned even if the player later deletes imported artwork.

### Toast

New unlocks arrive as a top-right toast that links straight to that card on `/achievements`. Bottom placement would cover the palette on phones, where the player's hand sits. Toasts stay expanded rather than stacked because a fan-out shifts under the pointer while you're trying to read it. A sage hairline runs down over six seconds to show remaining time without a close button, pausing on hover.

### Page

The menu links to `/achievements` from the footer. We tried four placements in the menu header and cut all of them because a second element there competed with the collection title. The footer hurts discoverability, which is why the toast links directly to the page.

Each icon shows what the award counts: a trophy for any artwork, a brush for catalog artwork, and a picture for imports.

Cards run one per row in catalog order. Grouping earned and unearned moved a card right after a toast pointed the player to it. Locked cards sit a tone lower with a hollow mark and no date, without badges or lock icons. Every card keeps a progress bar, even single-step awards, and earned cards keep a full bar even if the collection shrinks later.

## Installing, updates, and analytics

Colorwork installs as an offline PWA. Pages come from the network when it is available, so a refresh loads the newest version, and the cached app shell is only the offline fallback. The app never reloads mid-session. It checks for updates whenever the player returns to it, and a version that arrives while a session is open shows a neutral Reload toast with no timer. A version found while the page loads gets no toast. It waits until every tab closes, so older open tabs keep their cached code.

Analytics only run in production, using cookieless PostHog. Events never include imported image data, pixel data, or per-cell events. An imported board's id and URL come from its name, and we keep them so one board can be followed from import to completion. Alongside open, start, complete, and reset, a board sends milestone events as painting crosses 25, 50, and 75 percent so we can see where players drop off. Starting over lets milestones fire again. A `/play` link to artwork this browser doesn't have, such as a friend's import, reports its id before redirecting home. The error screen reports the crash that caused it with `captureException`, without automatic exception capture.

## Responsive layout

On phones, the tool rail scrolls horizontally above the board. From `sm` up, it runs vertically beside the board. Overflowing grid and flex children need `min-w-0` so they scroll instead of clipping at their min-content width.

