# Decisions

Every decision that the original brief did not dictate, with a one-line reason. Newest at the bottom of each section.

## Tooling

- **Vite 8, Vitest 5 and TypeScript 7 (latest at the time).** A new repository should start on current majors; Vite 8 builds with Rolldown, so multi-page inputs live under `build.rolldownOptions`.
- **One `tsconfig.json` with both DOM and Node types.** The Vite plugins and build-time image generation share code with the browser, and one config keeps that simple.
- **No `noUncheckedIndexedAccess`.** Pixel code indexes typed arrays in tight loops; the flag would add a guard on every pixel read without catching real bugs there.
- **`pngjs` as the only extra dev dependency.** It is small, pure JavaScript and is used at build time for the favicon, the social image, PNG sprite overrides and the output check; nothing of it ships to the browser.
- **Dev server on port 5173 and preview on 4173, both with `host: true` and `strictPort`.** `host: true` makes the page reachable from a phone on the same network; `strictPort` stops a second copy from silently moving to another port.
- **Mulberry32 for seeded randomness, pinned by a test.** It uses only integer operations, so a seed gives the same cake in every browser; the pinned values make any change to it visible.
- **`.gitattributes` forces LF.** The Docker image is built on Linux straight from the public repository, and this Windows checkout uses `core.autocrlf`.
- **A small CDP driver, adapted from an earlier project, in `scripts/lib/cdp.mjs`.** Browser checks need a real browser; the driver has no dependencies and already handles Edge's leftover processes on Windows.

## Process

- **The review brief (R1-R6) was folded into the original items as they were built.** It arrived while item 2 was in progress, before scoring, the stamp, the 720p view, PNG overrides or the copy existed; building the flawed versions first only to replace them would have been wasted work. Each R item still gets its own check, commit and status line in `plan.md`.

## Palettes

- **16 roles: bg, surface, outline, ink, muted, primary, secondary, accent, success, danger, cake, cake-shade, frosting, plate, paper, paper-shade.** The brief's example roles plus `outline` (sprites need a dark outline even where text is light) and `secondary` (the chat's color, opposite the host's `primary`).
- **Aliases (`text`, `on-primary`, `focus`, ...) map to roles per palette.** Pairings like "text on red" need light text in one palette and dark in another; aliases do that without a 17th color.
- **Every palette rule is a unit test:** WCAG AA for every text pairing, 3:1 for focus rings and button boundaries, 3:1 for the scored cake edge (`cake-shade` on `plate`), and at least 0.06 OKLab between any two colors. A palette that breaks a rule cannot be built.
- **Button boundary = fill or border.** In Party Paper the orange fill is close to the cream page, but every button has a dark ink border; WCAG 1.4.11 is met by either.
- **Party Paper's dunce cap is pale blue paper.** White is taken by the cards and cream by the page; a third near-white would fail the distinctness rule.
- **The ROTTED stamp is a filled red label with its own text color (`on-danger`).** Red text on a dark page cannot reach 3:1 in the dark palettes while staying a strong red; a filled stamp can.
- **Hex values live only in `palettes.ts`; the docs repeat them and a test keeps both in sync.**

## Fonts

- **Jersey 10 replaces Pixelify Sans.** Measured from the outlines, Pixelify Sans has no pixel grid (its "pixels" alternate between 101 and 80 font units), so it can never be crisp, which breaks the type rule. Jersey 10 sits on an exact grid, has real lower case and a sporty "derby" feel. Press Start 2P and Silkscreen stay.
- **Jersey 10's native size is 56/3 px (18.667 px).** One font pixel is 75 of 1400 units; fractional CSS font sizes are fine and keep every glyph pixel on a whole CSS pixel.
- **Latin subset, weight 400 only, `font-synthesis: none`.** The UI is English; synthetic bold smears pixel glyphs.
- **Two type scales per font (below and above 720 CSS px), body never below 16 CSS px.** Pixel fonts only come in whole multiples, so a phone and a desktop need different multiples for headings.
- **Default look: Chalkboard with Jersey 10 (`src/profile/defaults.ts`).** It is the recommended combination (see the final report): the classroom chalkboard is where a dunce cap belongs, and Jersey 10 is the most readable font on a stage and on stream.

## Tokens and theming

- **CSS tokens are generated from TypeScript into a virtual module (`virtual:profile/tokens.css`).** No drift between CSS and TypeScript is possible.
- **A tiny blocking boot script applies `?palette=`/`?font=` before first paint.** A module script runs too late and the default look would flash; it is a same-origin file because the CSP forbids inline scripts.
- **The UI pixel unit `--u` is 2 CSS px.** It matches one font pixel of body text in the 8 px fonts.
- **Pixel borders are four offset box-shadows.** They leave the corners empty (the notched pixel corner) without images or clip-path, and stay recolorable.

## Pixel stage

- **Stage scale is counted in device pixels, never below 1 CSS px per virtual pixel.** Device pixels keep every virtual pixel an exact square at ratios like 2.625; the 1 CSS px floor is the "no downscaling" rule from R3.
- **Fixed-scale stages report `exact: false` instead of pretending.** A 1x thumbnail on a 150 % display cannot be pixel-exact; the colors stay exact and the page says so.

## Sprites and images

- **Sprites are grids of role indices with a shared one-character legend.** Readable as ASCII art, diffable, recolorable, and usable in the browser, in Node and in tests.
- **The character art (caps, host, brain cell, avatar parts, wordmark, stamp) was drawn by a sub-agent working to a written contract**, while the scale, knife and infrastructure were built in parallel. Pixel art needs many render-and-look rounds; the contract fixed ids, sizes, color rules and anchors.
- **Scale beam, pans and base are generated in code (integer staircase per tilt step).** Exact symmetric steps are easier to guarantee in code than by hand; each step is still its own sprite.
- **Replacement PNGs are validated and converted at build time and baked into the bundle as role grids.** No PNG is decoded in the browser, so color management cannot shift a color, and a bad file can stop the build.
- **Source palette for replacement PNGs: Party Paper, as its own constant (`SOURCE_PALETTE`).** It is light and saturated, so mistakes are visible while drawing; keeping it separate from the default palette means changing the default never breaks existing PNGs.
- **An unknown file name in `assets/sprites/` is an error too.** A typo would otherwise be silently ignored.
- **Palette files for drawing tools (`assets/palettes/*.hex`, `*.gpl`) are generated and test-checked.** Artists load the exact palette instead of typing hex values.
- **Favicon: a `.ico` with 16 and 32 px PNGs of the 16 px cap; Apple touch icon 180 x 180 opaque (cap at 5x); social image 200 x 105 virtual pixels at 6x = exactly 1200 x 630.** 6x is the only whole factor that hits 1200 x 630 exactly; the touch icon is opaque because iOS fills transparency with black.
- **Stage text is rasterized from the active web font at its native size and thresholded to one palette color.** It follows the font switcher, stays crisp and never adds anti-aliased colors. Build-time images use no running text, since Node cannot rasterize the web fonts.
- **`%SITE_URL%` (default `https://duncederby.com`, override with `SITE_URL`) and `%THEME_COLOR%` are filled in by the plugin.** Open Graph needs absolute URLs, and no hex value may live outside `palettes.ts`.

## Half Baked

- **Cake shape: a 32-point polygon with five seeded harmonics, rasterized with exact integer tests, then cleaned (largest 4-connected component, holes filled).** Smooth, lopsided blobs; integer-only math keeps every device in agreement.
- **Irregularity is enforced, not hoped for:** at most 90 % mirror overlap and the middle of the bounding box at least 4 points off; otherwise the seed is re-rolled from the same RNG stream.
- **Bands: great = 49/51 or better (incl. Almost and Perfect), average = up to 40/60, terrible beyond. Tilt: 1 step up to 48/52, 2 up to 40/60, 3 beyond; 7 beam sprites in all.** Few, clearly different steps read on a stream; the bands follow the steps.
- **Rounding: left share rounded half to even, right = 100 - left.** Always sums to 100 and is symmetric (mirroring the cut mirrors the numbers).
- **Reaction lines are picked deterministically from the cake seed and the counts.** A replay of the same cut reads the same; a separate "perfect" pool is used only for exactly equal counts.
- **The cut line is drawn at device resolution on the boundary; the knife stays above the plate.** A boundary has no width in virtual pixels, and nothing should hide a cake pixel while aiming.
- **Touch uses `touch-action: pan-y`.** A vertical swipe still scrolls the page (and cancels the aim), so a phone visitor is never trapped on the stage.
- **The stage is an ARIA slider; the value text is the column, not the split.** Keyboard and screen-reader users can play, but the value does not give the answer away.
- **The pieces' own crust is redrawn along the cut face.** The outline of each piece is then exactly its scored boundary.
- **`?cake=<seed>` starts the demo with a known cake.** Useful for sharing a cake and for repeatable browser checks.
- **The empty plate stays on the stage after the cut.** Nothing fades in this profile; the plate marks where the cake was.

## Pages

- **The landing hero is centered; "Coming soon." is an accent badge directly under the headline.** R5 moved it into the headline area so a visitor sees at once that the full game comes later. (Wide screens: superseded by the two-column opening, see "Design review".)
- **The demo's result, reaction and "New cake" button sit directly under the stage; the instructions follow.** After a keyboard cut, focus moves to "New cake" with a minimal scroll, so the result on the stage stays in view. (Superseded: no scrolling from code, see "Design review".)
- **"How it works" has small illustrations (host, three viewers, the cap).** They use the profile's sprites and show the identity without using ROTTED on the landing page. (Superseded: the section was removed in the fifth brief; the cap is never decoration.)
- **The style guide keeps 24 generated avatars (R2 allowed 12).** They are one canvas and cost nothing; the Host loses sequence did not need the trade.
- **Host loses: everything at 2x on the host stage, three viewers on each side as "the chat", the stamp on the host's body below the face.** The dazed face is half the joke; 2x keeps it readable at thumbnail size.
- **The capture view is its own page at `/styleguide/capture/`, with the stage in the page's top-left corner.** Easy to crop in streaming software; the page states whether the current display can show it pixel-exact.

## Deployment

- **The Docker build runs the unit tests before building.** A broken palette or cake rule should never reach the server.
- **HTML is served with `Cache-Control: no-cache`, not `no-store`.** Browsers revalidate every time (a deploy shows at once) but can use cheap 304 responses.
- **No `upgrade-insecure-requests` in the CSP and no HSTS in the container.** Both would break plain-HTTP testing on the LAN port; HSTS belongs on the TLS-terminating proxy.
- **No `Cross-Origin-Resource-Policy` header.** Some link-preview clients load the social image directly; the image is public anyway.
- **`absolute_redirect off` in nginx.** `/styleguide` -> `/styleguide/` must not leak the container's internal port behind a proxy.
- **Healthcheck on `/healthz` with busybox `wget`.** It is already in nginx:alpine; no extra packages.
- **`pull_policy: build` on the service.** Portainer's Git polling runs a pull before every redeploy (Portainer 2.33 source); the locally built image is on no registry, so that pull failed (tested with Docker Compose). With `pull_policy: build` the pull is skipped and the image is built from the new commit.
- **`LANDING_PORT` and `SITE_URL` are the only stack variables, both with defaults (8080, https://duncederby.com).** Server-specific values live in the Portainer stack, never in the repository.
- **Deployed as a Git-based Portainer stack, `duncederby-landing`, with automatic updates by polling every 5 minutes.** Pushes to `main` deploy themselves; the image is built and tested on the server, so a failing test never replaces the running site.
- **The host port was chosen at deploy time as the first free port counting up from 8080.** It is a stack variable on the server and is not recorded in the repository.
- **Server details (addresses, ports, tokens) are kept out of the repository, commits and docs.** The repository is public; the Portainer API was driven from a local script that reads the credentials from the user environment.
- **A browser warning about `Cross-Origin-Opener-Policy` is expected when the stack is opened over plain HTTP on a LAN address.** Browsers only honor COOP on HTTPS or localhost; through the HTTPS reverse proxy the header applies and the warning goes away.

## Neutral match format

- **The public copy and the specimens make no promise about the match format.** It is not decided yet; step 3 reads "See the host's answer, then the truth." and nothing mentions round counts or "first to N".
- **Scores in specimens became neutral labels: "Host loses" in the Host loses sequence, "Host vs Chat" in the stream and phone mocks.** A score implies a format; a label names the moment without one. The new stage helper `drawLabel` draws them.
- **The score display stays a primitive with sample numbers ("Host 2-1 Chat"), captioned as a sample.** The game will need it whatever the format turns out to be.

## Fixes found by the checks

- **Reduced motion turns animations and transitions off (`animation: none`, `transition: none`), instead of the common 0.01 ms reset.** The reset makes every property change a transition (transition-property defaults to `all`), so colors could blend for a frame; found by the browser check.
- **The wordmark is capped at 4x below 720 px (6x above).** At 6x on a 360 px phone the logo filled the first screen; at 4x the cake starts on it. (Superseded by 2x on phones and 4x on wide screens, see "Design review".)
- **A palette-styled 404 page (`404.html`, served by nginx for unknown paths).** nginx's default error page is white and outside every palette.

## Design review (fourth brief)

- **The landing demo runs on its own 180 x 148 demo stage instead of the 180 x 320 phone stage.** On the phone stage the scale stood below the plate, so the result needed twice the height; on the demo stage the scale takes the plate's place after the cut and the result shows where the visitor was looking. The phone stage stays the game's viewer stage.
- **Pivot 30 px below the cake's center on the demo stage.** Measured over 3000 seeds, the largest plate reaches 61 px above and below the center and the knife rests 19 px above it; pieces on a fully tipped scale reach 110 px above the pivot and the foot 29 px below. With that offset both scenes cover the same rows, so there is no empty band above the plate.
- **Pieces are trimmed to their own rows.** A piece kept the whole cake's height, so a piece without pixels in the bottom rows floated above its pan.
- **No text on the demo stage.** The result moved into the page next to the stage, where it can be large and is plain text for every reader; the stage has no room left above the plate.
- **Two columns from 960 px: text left, stage and result right, both top-aligned.** Top alignment means nothing moves when the result appears. The demo column is at most 720 px (4x) and shrinks with the viewport height, so a height-limited stage is not boxed in empty space. (The demo column now holds the cast too, at most 1008 px, see "Playable pitch".)
- **The stage height is limited so the stage, the result's reserved space and a 16 px margin fit in the first screen, never below 2 CSS px per virtual pixel.** At 1366 x 768 that gives 3x, at 1920 x 1080 4x; the result block reserves its full height before the cut.
- **The wordmark is capped at 4x on wide screens (was 6x).** The design review found that the logo outweighed the joke; the art is unchanged.
- **No scrolling from code.** After a keyboard cut, focus moves to the button with `preventScroll`; the layout keeps the result in view instead.
- **One column below 960 px, in the order logo, headline, badge, "Try one", stage, instruction or result, description.** The wrappers of the two desktop columns dissolve (`display: contents`, plain divs only, so no role is lost) into one grid. The description follows the demo on phones because at 360 x 800 the cake and its whole result only fit the first screen without it.
- **The instruction and the result share the grid cell under the stage.** The result replaces the instruction where the visitor is looking, and the cell keeps the result's reserved height, so nothing jumps.
- **The wordmark is 2x on phones.** At 3x the result of a cut ended below an 800 px screen; 2x keeps the art crisp and the joke on screen.
- **The cake's look is fixed by rules, not by a drawing: crust edge, icing top, a stretch of piped blobs along 32 % of the outline, one berry cluster, three quarters of the top plain icing.** Every seeded cake gets the same look, and the rules are what the tests hold the generator to.
- **Two aliases, `icing` and `piping`, instead of new colors.** Icing is `paper` in Chalkboard and Arcade Night (their palest warm color) and `frosting` in Party Paper, whose paper is the blue cap; piping is `primary`, or `accent` in Party Paper where primary is orange. No hex value changed, so every palette test still holds.
- **The piped blobs are 6 x 6, one pixel inside the crust, centers at least 6 px apart.** Smaller blobs read as sprinkle noise at 1x; this size reads as a scalloped border at 80 px across and leaves the middle calm.
- **One berry cluster of three berries (10 x 9), placed from the middle of the piped stretch towards the center, at least 4 px from the crust and from every blob.** Over 1500 seeds it always fits; the test checks 200 seeds and that no other berry red is on the top.
- **The cut face is drawn inside the piece, as stripes along the cut: crust, sponge, sponge, jam, sponge, sponge, icing, line.** A stripe parallel to the cut reads as the face folded towards the viewer, which is all the depth the top view allows; it changes colors inside the piece and never its pixels, so what is scored stays what is seen.
- **The face is drawn only in rows where the cut separated cake on both sides.** Rows where the outline merely ends at the cut column are the cake's own edge, not a face.
- **The shadow is offset 4 px (was 2) and keeps one pixel of plate between itself and the cake.** At 2 px the dither touched the crust and read as a dark edge of the cake; at 4 px with a gap it is a band on the plate. (Superseded: no shadow at all, see "Playable pitch".)
- **New contrast rules for the cake: `icing` against `cake-shade` 3:1, `danger` against `icing` 2.5:1, and OKLab distances for pairs that differ in hue more than in lightness (`piping`/`icing` 0.08, `cake`/`icing` 0.15, `danger`/`cake` 0.14).** Piping on icing is nearly the same lightness in every palette (contrast 1.01 to 1.30); the blobs are told apart by hue and by their shaded side, so a lightness rule would fail for the wrong reason.
- **The reference image and the sound sketches in `docs/reference/` are ignored by Git and Docker, and `check:dist` fails on any file type the site does not ship or any path with "reference" in it.** The repository is public and the reference is not ours to publish; the cake is generated in code and nothing traces it.
- **The style guide's cake sheet shows each cake on its plate and, next to it, its two pieces at the best cut.** The cut face is part of the look, so the sheet has to show it.
- **A 500 ms beat with the tipped scale alone before any number appears.** Long enough to see which side sank, short enough that the numbers do not feel withheld; under reduced motion the result is shown at once.
- **The split, the reaction and "One more cake" appear together, with no hold before the button.** The button appears where the instruction was, never under the finger on the stage, and a visitor who has read the joke should not wait to play again.
- **The split uses the display step, "Almost 50/50 · right heavier" and "Perfect 50/50" the h1 step, the reaction line the h3 step in `text`.** Numbers are short and can be the largest thing; the word labels must still fit one line in a 540 px column at 1366 x 768; the reaction is the joke, so it is full color, not muted.
- **On phones "right heavier" goes on its own line instead of the dot.** At h1 the label does not fit 328 px, and breaking inside "right heavier" read as two unrelated words; the text is unchanged for screen readers and copy.
- **"How it's scored" is a native `<details>` disclosure, closed at first, under "One more cake".** No script, keyboard and screen readers handle it, and it does not compete with the button.
- **Exact cuts also get "How it's scored" ("Both halves: 2400 pixels.").** The control stays in the same place for every result; the brief only says what an ordinary and a near-miss cut put there.
- **Screen readers get one live update when the cut is made: the result in one sentence, then the reaction line.** The visible result waits for the scale, which a screen reader user cannot watch; the reaction is the joke, so it belongs in the same update rather than a second one.
- **The result reserves the height of a display-size split, a two-line reaction, the button and the disclosure.** At 1366 x 768 the stage stays at 3x and at 1920 x 1080 at 4x with that reservation. (Superseded: the room is measured, not reserved, see "Playable pitch".)
- **The instruction moved from the text column to right under the stage on wide screens too, in the same cell as the result.** "Next to the cake" means where the eye is when aiming, and sharing the cell keeps the stage at 3x and 4x.
- **Touch or mouse is chosen by the last pointer used; before any input, `(pointer: coarse)` means touch.** A laptop with a touch screen gets the text for what the visitor is actually doing.
- **The keyboard instruction shows on keyboard focus (`:focus-visible`) or once an arrow key is used, and goes away when the stage loses focus or a pointer presses it.** Clicking the stage also focuses it, and a mouse user should not be told about arrow keys.
- **The instruction is written by the demo, not the HTML.** The cake itself needs script, and a static text would show the wrong instruction on phones until the script runs.
- **The instruction is in `text`, no longer small and muted (lead step, see below).** It is the only instruction and it says how to play.
- **Jersey 10's lead step is 2x from 720 px (was 1x), and the description, the instruction and the three steps use it.** At 1x the cap height is 10 CSS px, which is what made them hard to read on a laptop; 2x is the next size the type scale allows, and Press Start 2P and Silkscreen already step up their lead on wide screens.
- **Jersey 10's h2 is 3x from 720 px (was 2x).** With the steps at 2x, "How it works" was the same size as its own steps; the demo's "Try one" heading next to the description keeps the h3 step (2x) on wide screens so it does not outweigh the headline.
- **Line heights for Jersey 10's running text: small 24, body 25, lead 24 font pixels (were 22).** About 2.4 to 2.5 times the cap height; 28 was tried and lines fell apart at 1x.
- **Headings balance their lines, short paragraphs avoid one-word last lines (`text-wrap`).** "chat." alone on a line read as a separate thought; browsers without support simply wrap as before.
- **The description lost "The same challenge for everyone."** Step 2 says it ("Everyone plays the same 20-second challenge"), and the description now reads in three short beats.
- **The browser checks measure the scale-first order frame by frame with a recorder in the page, and wait for its own last frame before reading it.** Reading as soon as the demo reports "done" raced the recorder's final frame under reduced motion.
- **The cake is judged by eye on a 360 x 800 screenshot and on the stage sampled at one device pixel per virtual pixel.** That is the cake at its real size (about 100 px across); downscaling pixel art to a smaller non-integer size would judge blur, not the drawing.

## Playable pitch (fifth brief)

- **Item 4 (the cast) was built first.** The opening composes the Host and the Judge around the demo, so the sprites had to exist before the layout could be judged; each item still got its own commit.
- **The cast is imported into role grids written as a TypeScript sprite module (`art/cast.ts`), not copied as PNGs into `assets/sprites/`.** That folder replaces code-drawn placeholders with Party Paper PNGs; the cast is Chalkboard art and has no placeholder. A role grid is the profile's sprite format, diffable as rows of characters, and needs nothing at build time.
- **Sprite ids `host-48` and `judge-48`.** They follow the source names and the size suffix of `dunce-cap-16`/`-32`; the 32 px `host-avatar` stays for the Host loses scene in the style guide.
- **The importer reuses the PNG override validation with Chalkboard as the palette.** One code path reports an off-palette color with the file, the color, its count and first position, and rejects partly transparent pixels.
- **A manifest entry can say `origin: 'imported'`.** The style guide labelled every non-PNG sprite "code-drawn", which is wrong for the cast.
- **The cast keeps `ink` (the Judge's white) and `paper` (skin), against the sprite conventions.** The brief says to keep the supplied colors; in Chalkboard they are exact, and the cast is only used where Chalkboard is the palette.
- **`check:dist` checks that every row of both derived sprites is in the bundle.** The minifier joins string arrays into one delimited string, so rows are matched as whole runs of legend characters, not as quoted literals.
- **From 720 px the Host and the Judge stand beside the stage, on its bottom edge, at exactly the stage's scale: the Host on the left pointing right at the cake, the Judge on the right facing the visitor.** The Host's pose points at the cake only from the left; neither sprite is mirrored, so the supplied art stays as drawn. One scale for stage and cast keeps every pixel the same size.
- **On phones (below 720 px) they flank the logo at 2x instead.** At 360 x 800 the result needs the stage to end at about 630 px; a cast row above the stage would push "One more cake" off the first screen, and the corners of the full-width stage are used by the plate and the scale. Beside the logo they cost 18 px; the Host points at the cap in the logo, right above "Somebody has to wear the cap."
- **The scene's columns are proportional to the virtual widths (37 : 180 : 35, the cast with 4 px of air).** Whatever whole-number scale the stage picks for its column, both figures fit their columns at the same scale, without a layout loop. The cast follows the stage through the demo's new `onFit` hook.
- **The cast steps in by the stage column's unused margin (`--cast-pull`, measured in `landing.ts`).** A whole-number stage rarely fills its column exactly; without the pull the figures stood up to 80 px away from the stage on a tablet.
- **The opening is at most 1600 px wide (was 1360).** At 1920 x 1080 the pitch column and the 4x scene (1008 px) need it; below that the stage would drop to 3x.
- **No space is reserved for the result.** The empty band under the stage before the cut was the reservation; the stage is now sized with the measured height of an invisible, out-of-flow `#demo-room`, and the page grows below the result when it appears. Nothing above the result moves.
- **"Try one:" is its own line, then "cut the cake in half." in one piece.** Balanced wrapping split the heading as "Try one: cut / the cake in half." on phones.
- **No shadow under the cake.** The dither hugged the crust and read as a dark edge of the cake; the crust on the plain plate is the silhouette. A test checks that the 3 px around the cake are plain plate.
- **The landing page is always Chalkboard (`<html data-palette-fixed="chalkboard">`), honored by the boot script and `initTheme`.** The brief fixes the palette and the cast is Chalkboard art; `?palette=` still switches the style guide and the capture view, and `?font=` still works everywhere.
- **The cap: the demo did nothing with it after a poor cut, and still does nothing.** The brief says to keep the demo's behaviour; the logo is the only cap on the page. "How it works" was removed with its cap illustration (decoration) and its 20-second claim.
- **The skip link and "Playable here" target `#demo` on the scene, a real box at every width.** The old target dissolved with `display: contents` on phones and could not be scrolled to; `scroll-margin-top` keeps the heading above the stage in view.
- **The mode cards live in `src/site/content/modes.ts` and are rendered into the HTML at build time** by a landing-only Vite plugin (`src/site/vite/landing-content.ts`) that fills `<!-- landing:<name> -->` markers. The text is in the page without script, the data has one home, and the same pure render function serves the unit tests and the browser check. In dev the content is reloaded on every request.
- **A destination must be a path on this site or an https URL; anything else stops the build.** Blocks `javascript:` and typos; an empty string counts as no destination. The link text is "Play <name>".
- **"Coming" is a quiet tag (muted text in a thin ring, no fill, no shadow), not a disabled button.** It must not look like something to press.
- **Mode names in yellow chalk (`primary`) at 2x, the text at the lead step.** Jersey's steps are coarse: on wide screens name and text are both 2x, so color carries the hierarchy. `primary` on `surface` and `bg` is a landing-only pairing; `src/site/landing-colors.test.ts` holds it to AA in Chalkboard.
- **Every block of the landing page shares the opening's 1600 px width.** At 1040 px the sections started 160 px right of the opening's left edge at 1366 x 768.
- **The game list lives in `src/site/content/games.ts` (name, line, status, icon id together) and is rendered at build time like the modes.** An unknown icon or status stops the build; the list wraps by itself, so a seventh entry needs no layout change (a unit test adds one).
- **Six original 16 x 16 icons in `src/site/game-icons.ts`, landing-only, not in the profile's manifest.** The games they stand for are ideas; the profile's sprites are the ones the game will draw. Objects are outlined, chalk marks (the dashed ring, the box, the arrow) are plain strokes; the cake halves get the demo cake's brown crust as their edge, because a black outline melts into the board. Tests: 16 x 16, no `ink`/`surface`/`bg`, no isolated pixel, six different drawings.
- **Game rows: icon left of the name, line and status; one column with a rule between rows on phones, two columns from 720 px.** Compact rows scan faster than six cards; the icon is decoration (the name carries the meaning).
- **"Playable here" is the only link; "Being built" and "Idea" are plain muted text.** As the brief says; the link goes to `#demo`.
- **"Got an idea for one?" is two paragraphs at the lead step, 22em wide.** Ordinary copy, no button or link; 22em keeps about 45 to 50 characters per line at 2x.
- **The social preview is the finished cover illustration (v2, `dunce_derby_cover_v2_social_1200x630.png`), imported once into `assets/social/cover-1200x630.png` (`npm run cover:import`) and published as `/social-cover.png`.** V2 arrived while the first cover was being wired in and replaced it before anything was pushed, so `/social-cover.png` has only ever served v2. Its alt text describes v2: the Host, the falling cap, the friends on their phones, the cake halves on a scale and the Judge's "50 50?" sign. The derived file holds the source's exact pixels re-encoded as plain RGB with only IHDR, IDAT and IEND: the source's embedded `caBX` chunk (a content-credentials manifest) is dropped, so nothing but the picture goes into the public repository. A new file name instead of `social-preview.png` makes link-preview caches fetch the new picture.
- **Exception to the palette rule: the cover is painted art and is exempt from the Chalkboard palette check.** It is never drawn on a page, only named in the preview metadata. `check:dist` exempts exactly `social-cover.png`, and only when it is byte for byte the committed file at 1200 x 630 with no metadata chunks; the favicon, the touch icon, every canvas and every authored UI color keep the check (the browser check still reads every canvas pixel and the text-hidden screenshots against Chalkboard).
- **The profile plugin takes a `socialImage` option instead of generating `social-preview.png`.** The generated scene stays the profile's default for the game; this site publishes its cover. (It showed a host wearing the cap, which the landing page no longer does anywhere.)
- **Preview text: title "Dunce Derby: somebody has to wear the cap", og:title "Dunce Derby: cut the cake in half. Playable now."** The tab carries the pitch; the shared link says first that the cake can be played now. og:image has its type, size and an alt text, also as `twitter:image:alt`.
- **The style guide's type specimens use the new copy.** They still said "Everyone plays the same 20-second challenge", which the brief removes from the public site.
- **The browser check renders a fixture (one destination, one null, one blank) into the live page** with the build's render function, then tabs to the link. It exercises the real stylesheet and focus ring without shipping a second page.

## The moment (sixth brief)

- **Items keep the brief's numbers (M1 to M9) and item 8 was built first.** The duel draws the cap on the Host and needs his poses; every item still gets its own commit.
- **The replaced Host source was imported unchanged.** It differs from the committed grid in 33 pixels, all in the headset (crust and shade became `muted` with a `plate` highlight); every pixel is a Chalkboard color, so the import's own check passed.
- **Poses are patches on the imported grids, not edited copies.** `.` keeps the imported pixel and `-` clears it, so a re-import carries through to every pose; a patch pixel outside the pose is an error. The manifest gets a third origin, `derived`.
- **The cap the Host wears keeps the logo cap's red band; its bottom edge is `paper-shade`.** It must read as the same cap as the logo; an outline where it meets his crust-brown hair merged with the hair line, the paper-shade edge separates them. It sits 14 rows above his head (`HOST_CAP_AT`), so a scene leaves that room above him.
- **The cake's `piping` alias became two cream aliases, `cream-light` and `cream-shade`.** The rosettes are cream, so they need a highlight and a shaded side of the cream rather than a second color: Chalkboard `ink` and `paper-shade`, Party Paper `surface` and `cake`, Arcade Night `ink` and `plate`. No hex value changed; the new pairs have their own minimums in the palette tests (the soft second tone is held only to the general 0.06 OKLab floor, because it is meant to be soft).
- **Rosettes are 6 x 6 with a swirl, about 7 pixels apart along a traced ring.** At 5 x 5 and touching they read as a rope; a pixel of icing between them makes each one a rosette. The ring is traced pixel by pixel (Moore neighbor tracing) because ordering it by angle interleaves the two sides of a concave stretch; its length is divided into equal stretches, so the spacing is even all the way round, also where the ring closes.
- **The second tone is the middle of the top lit in `cream-light`, moved three pixels towards the top left.** A whole lighter middle read as pastry with a white filling; the moved highlight leaves a crescent of plain cream on its lower right, so the top reads as a thick, lit layer. It is computed from the outline, never from the half line.
- **Three to five single berries instead of one cluster, with a `frosting` highlight.** "A few berries" reads better as separate berries. `frosting` joins the cake colors, so the highlight counts as cake.
- **Berries stay 8 columns from the half line, never have a mirror twin, and leave an off-center gap.** Keeping away from the line alone would leave an empty band centered on it, which would itself show the middle; the gap is therefore at least 4 pixels off-center, and no two berries on opposite sides match in distance and height.
- **The cut face got wider: crust, sponge, jam, cream, sponge, two rows of cream and the fold.** Two sponge layers with a band of jam and cream between them, as the brief asks, in ten stripes.
- **The proof that decoration changes no score is per column.** If every column of the drawing has exactly the mask's pixels, every cut counts the same whatever is drawn; the test also counts both pieces, cut faces included, at three cuts of 200 cakes.
- **The Host and the Judge are drawn in the demo stage, not beside it.** The finger, the cake and the sign only line up in one pixel grid, the cap must land on the Host in the same grid as the scale, and the poses are sprite swaps; one canvas keeps one scale for all of it. The cast canvases beside the logo and beside the stage are gone.
- **Two duel layouts, switched at 1100 px: wide 244 x 148 and tall 180 x 208.** Wide puts the Host left of the pans with his fingertip on the cake's middle row and the Judge right of them, feet on one floor, so no piece on a pan can ever stand in front of them. A phone cannot fit the cast beside a 140 px plate at 2x, so tall puts both in a band over the plate, with the cap's room above the Host and the largest plate's knife below the band; pieces on a fully tipped scale stop 2 px under it. The stage switches layout on resize without a new canvas (`PixelStage.resize`).
- **The Host's odds: 70 % near the middle (48/52 to 44/56), 15 % excellent (49/51 or better), 15 % misses (35/65 to 15/85); half of the excellent ones are the best cut.** Picking uniformly among great cuts made him exactly right on none of 1000 cakes; "the Host can be exactly right" needs the best cut sometimes. Over seeds 0 to 999: 135 excellent (2 exactly 50/50), 702 near, 163 misses. No human win rate is claimed anywhere.
- **The brag is one of three lines, picked from the seed.** The same cake always gets the same brag, like everything else about it.
- **The bubble and the result panel are HTML placed over the scene from the layout; the YOU and HOST labels are pixel text in the canvas.** The bubble and the panel are read by everyone, follow the type scale and need no rasterizing; the labels belong to the lines they mark and move with them. Tails are stepped box-shadow squares, so no diagonal edge is smoothed into a color outside the palette.
- **YOU is a solid `outline` line with a white label; HOST a dashed `danger` line with a red label.** Different patterns as well as colors, so the two read apart without color. Each label stands beside its own line on the side away from the other, so close cuts never overlap; the same cut is one line labelled "YOU + HOST".
- **The result panel replaces the large split under the scale.** It holds both splits (the formatter's main part, so "Almost 50/50" without "right heavier"; the explanation covers equal-looking splits) and the verdict line. Phones: the two cuts side by side with a paper-shade rule in the band over the plate, so the outcome is on the first screen with the scale. From 1100 px: two rows beside the stage, the tail at the raised sign. The page keeps a column for it on each side (`--duel-side`).
- **"The Host wears the cap." is the verdict line for a visitor win.** The brief gives the other two lines; this one names what the visitor sees happen.
- **"One more cake" appears at the cut; the reaction, the explanation and "How it's scored" keep their room invisibly until the verdict.** The visitor never waits for an animation, and nothing moves under the pointer when the texts appear.
- **The stage is sized to fit the first screen from the top of the page again, never below 2x.** The old room measured for the result under the stage is gone: the result now sits in the panel.
- **Chalk dust: eight specks in `muted` and `plate`, thrown from both ends of the brim, falling for 640 ms.** Each simply stops being drawn; nothing fades.
- **The screen-reader sentence names both cuts, the winner, the explanation and the reaction.** It is still one live update at the moment of the cut, because the reveal cannot be watched.
- **The content is at most 1280 px wide (was 1600).** At 1920 px that leaves 320 px of board on each side, and the duel still fits a 3x stage between its two 240 px overlay columns; at 1366 px the margins are a thin 43 px and get small marks.
- **The doodles are chalk strokes generated in code, not sprites.** Lines are rasterized pixel by pixel (Bresenham) at any angle, so nothing is rotated; nine kinds (scribbles, arrows, dotted cut lines, lopsided cakes with a wrong cut, crooked circles, scales, parcels, smudges, half-wiped areas) in `muted` chalk dust and `surface` wipes only, the board's quiet tones. No text, no digits.
- **Each margin is cut into 64-pixel slots, each seeded by its side and index.** No slot repeats (tested on 40), the sides are not mirror images, and a page that grows only adds slots at the bottom, so opening "How it's scored" never moves a mark above it. Wider margins get a larger scale (2x, 3x, 4x) and up to three marks per slot.
- **The board is one absolutely placed layer behind the content, measured to the footer's bottom.** Measured by the page's scroll height, it fed back into its own height (an absolutely placed box adds to the scroll height) and the page kept growing past the ledge; found by eye on the first full-page picture.
- **Gaps get their own in-flow strip (48 px) between sections, with two marks on a phone and up to four on wide screens.** Marks there can never sit behind text, and the strips are the only board marks a phone gets besides the ledge.
- **The ledge closes the footer: wood with a lit edge, an eraser, a white stick broken in two, a yellow and a blue one, dust in clumps.** Its colors are the wood and chalk of the board (`cake-shade`, `paper-shade`, `cake`, `muted`, `ink`, `primary`, `secondary`); evenly spaced dust read as a dashed line and was clumped.
- **The tally: YOU in chalk white, HOST in yellow chalk, strokes in the same colors, the headings as pixel text.** Yellow is the Host's color (`primary`); his red (`danger`) fails text contrast on the board. It sits under the result on phones and beside the stage's bottom-left corner from 1100 px. It lives in a variable only.
- **The tally counts each cake exactly once, also when "One more cake" comes before the verdict.** The outcome is decided at the cut; leaving early must not lose a stroke. A new stroke is drawn in 260 ms (the fifth one left to right); under reduced motion it appears.
- **The poster is pinned in a full-width band at the top, its width set by its height, rather than cover-cropped to the band's full width.** A full-width strip of a 16:9 painting at under 40 % of the screen's height would cut either the faces or the scale; as a poster with the used board around it, every crop keeps its composition.
- **Desktop crop: the full width, rows 0 to 1340 (2.03 : 1).** The Host presents, the Judge questions with his sign, the scale with both pans shows why; the falling cap stays at the top, and the calm board above the Host carries the logo. **Phone crop: columns 100 to 1740, rows 600 to 1380 (2.10 : 1)**: the Host's confident face and the unfair scale, no falling cap.
- **On phones the logo, the tagline and the status sit on a plate under the picture.** No calm part of the phone crop holds the logo at 2x (a quarter of the width and half the height) without bringing the falling cap back in; the brief prefers the face and the scale.
- **Desktop: the logo on the calm board over the Host's head; the tagline and the status on a plate beside it when the poster is at least 760 px wide (a container query), otherwise in one line on a slim plate under the picture.** On a smaller poster the column beside the logo wrapped the tagline into five lines over the Host's face.
- **Poster height from 720 px: `clamp(200px, 100svh - 540px, 40svh)`; the headline drops to the h1 step under 1000 px of height.** At 1366 x 768 the stage, the result panel, the reaction and "One more cake" then stay on the first screen (2x stage); at 1920 x 1080 the stage is 3x. Never more than 40 %, under the brief's 45 %.
- **The overlay columns beside the duel are a fixed 240 px.** With 21vw they took 360 px at 1920 and left the stage only 2x; the bubble and the verdict wrap inside the column.
- **The stage is sized again once the fonts arrive and whenever the poster changes size, and the bubble and the panel are placed again whenever they or the scene change size.** Both were found at 1920 x 1080: the fallback font put the stage lower (it stayed 2x), and the bubble was placed with its fallback-font width.
- **AVIF with a JPEG fallback, encoded by Pillow in `scripts/import-poster.py`.** The Node toolchain has no AVIF encoder, and an image library like sharp would put native binaries into every Docker build; Python is needed only to re-import. Every browser that runs the site's ES2022 modules decodes AVIF; the JPEG is for the rest.
- **One phone file, 960 px wide (72 KB AVIF, 110 KB JPEG); desktop 1000 and 1800 px (60 and 155 KB AVIF, 94 and 254 KB JPEG).** 960 px covers a 3x phone; the desktop sources only match from 720 px, so a phone fetches the phone file alone. Budgets: 150 KB phone, 350 KB desktop, checked by the import, the tests and `check:dist`.
- **Only the poster files are exempt from the palette check, by the SHA-256 in their committed manifest.** Any other photo or painting in the build is a finding, and so is a poster file over its budget. The frame, the logo, the plate, the pins and the tape keep the check.
- **The poster's files carry pixels only.** No EXIF, no color profile, no XMP (tested on the JPEG markers and the AVIF boxes).
- **Two red pushpins and a strip of tape hold the poster, as landing-only pixel art.** The tape's slant is drawn row by row, never rotated.
- **The modes section: "Somebody has to wear the cap." with one muted line under it, and cards without a status.** The line says once for all three that the game is in the making, so a "Coming" tag on every card would repeat it; a card with a destination still gets its "Play" link at its bottom. The style guide's type specimens use the new copy.
- **The game icons are 3x at every width (48 px, two lines of 25 px body text).** The earlier session had made them 3x from 720 px and 2x on phones; only the phone size changed, so nothing was enlarged twice.
- **Every game status is a bordered tag in the small step; "Playable here" is the same tag as a link, in chalk white with a yellow ring.** It must read as the one control among the tags; the ring and the underline say "link" without a button's weight.
- **The closing ask is one heading and one paragraph, with no control.** "What's the next cake?" and the brief's paragraph at the lead step; the question is asked once on the page (tested), and nothing submits anywhere.
- **The Judge's raised sign is a 37 px wide pose.** The sign is held out beside his face on a bent arm; inside the imported 31 px it would cover his ear. His head, his other side and his legs stay exactly as imported (tested).

## Verification

- **`scripts/check-dist.ts` checks the build output; `scripts/verify-browser.mjs` checks a running build in headless Edge.** The first proves what is authored, the second what is actually rendered, per palette.
- **The font copyright URLs are allow-listed in the third-party check.** They are license text shown on the style guide, never requested; the browser check confirms no request leaves the origin.
- **The UI-color screenshots are taken with `Page.setBypassCSP`.** The check hides text with its own injected style, which the production CSP (correctly) blocks; the routes check runs with the real CSP and confirms no violations.
- **Browser checks run against the Docker container on `LANDING_PORT=8089` here.** Docker Desktop's backend already listens on 127.0.0.1:8080 on this machine; the default stays 8080.
- **The keyboard round runs at 1366 x 768 (was 360 x 800), once with normal and once with reduced motion, and every stop must show a focus ring.** The fifth brief asks for the keyboard on a laptop-sized screen; a ring that only exists in CSS is not proof, so `:focus-visible` and the computed outline are read at each stop.
- **The result check also holds the reaction to its band.** The line must come from the pool `judgeCut` picks for those counts (the perfect pool only for equal counts) and end the screen-reader sentence; numbers that agree with a wrong joke would still mislead.
- **The cast is checked pixel by pixel on the page**, sampled once per virtual pixel against the imported grids in Chalkboard, and the page's canvases are counted. That proves both "drawn as supplied" and "nobody on the page wears the cap" without a picture comparison.
- **The clean-checkout check exports the committed tree with `git archive`.** A local `git clone` is refused by Git's ownership check on this machine, and changing the global `safe.directory` setting was not ours to do; the archive is the same tree without the ignored `docs/reference/`.
- **The browser suite was rewritten for the duel (sixth brief).** Fixed cakes and columns cover a visitor win, a Host win, mirrored cuts, identical cuts and equal-looking splits in both directions; the expected splits, verdicts and explanations are computed in the check itself from the same pure modules (`cake.ts`, `host.ts`, `duel.ts`), and the cap is proven by sampling the stage where it rests. The old count of twelve canvases and the separate cast canvases are gone with the cast's move into the stage.
- **The first screen is measured after `document.fonts.ready` and after the poster has loaded and decoded.** The brief asks for it, and the stage is sized from where it starts, which the headline's font and the poster decide.
- **The UI-color screenshots hide the poster's painting and nothing else.** It is the one painted exception on a page; its frame, the logo over it, the plate, the pins and the tape stay in the picture and keep the check.
- **`?cake=` takes a list (`?cake=4,4242,45`): the first cake and the next ones in order, then random ones.** The tally can only be checked across cakes of one visit; the list is harmless for visitors and repeatable for checks.
- **The stage records what its comparison drew (`data-compare`: "YOU:46 HOST:78" or "YOU + HOST:57").** Pixel text cannot be read back from a canvas; the record and the dashed line's pixels together show one line or two.
- **The weight of a cold phone load comes from Resource Timing** (compressed sizes as served), written to `.verify/cold-phone-load.json`.
- **Found by the suite: at 1366 x 768 a reaction that wrapped, or the explanation line, pushed "One more cake" below the first screen.** The result block now uses the content's width on wide screens (the reaction is one line up to 30em), the explanation moves into the result panel from 1100 px (it belongs to the outcome), and the poster gives way a little more on short screens (`100svh - 580px`).

## Second look (seventh brief)

- **Everything stays local until the owner approves a push.** The deploy of the sixth brief waits too; the captures are shown first.
- **The poster frame takes the mode cards' margins (the panel's) and spans the content.** Its outer edges then match the cards' at every width (measured: 77 to 1285 px at 1366, 354 to 1562 at 1920, 18 to 338 on a phone); never full bleed.
- **Wide posters are one poster: a board-green field with the logo, the tagline and the status beside the picture.** The frame is wider than the painting needs; the extra width carries the title instead of stretching the painting. The field takes what the picture leaves (at least 340 px), the logo is 3x there, the tagline one step larger than on the plate. Below a 900 px inside (tablets) the stacked composition of phones is used with the desktop crop.
- **New desktop crop: columns 60 to 2680, rows 300 to 1390 (2.40 : 1).** The logo no longer needs the board above the Host, so the crop starts at his hair: his grin and presenting hand, the sofa players, the Judge's face and readable sign, and both pans with their unequal pieces; the cap loses only its tip. Ending at 1350 cut the left pan's dish, so it ends 40 px lower.
- **The picture's height: `clamp(170px, 100svh - 510px, 40svh)`, and never wider than the frame leaves beside the field.** 45 % is a limit, not a target: at 1366 x 768 the poster is 35 % and the instruction ends at 715 px; at 1920 x 1080 it is 34 % with a 3x stage.
- **The poster band is the container for the container query.** A container cannot style itself, and the frame's grid had to be set from outside it.
- **The wide bubble stands in the stage above the Host, in a box that ends at column 61.** The widest cake starts at column 65 and the knife parked on its edge reaches 62, so the bubble can never cover the cake, the aiming line or the knife, whatever the cake. On phones it stays in the band beside his face. It takes no pointer, so the stage under it stays fully playable.
- **The bubble uses the larger text when it fits its box, the body size otherwise (`data-fit`).** At 2x the box above the Host is 120 x 110 CSS px: "Mine's dead center." fits there in two lines at the body size; at 3x it fits at the h3 size.
- **Tails are drawn in the stage's pixels (`--tp`), six long, slanting from three wide to one.** Four 2 px squares read as a smudge at 1366 px; in stage pixels the tail belongs to the scene's grid and is unmistakable at every scale. The overlay stands one tail length off its anchor, so the tip touches the Host.
- **"Mine's dead center." opens every visit; later cakes take a brag from the seed.** The first line a visitor reads should be the setup of the joke. A count of cakes in memory decides; nothing is stored.
- **The margins are carried by wiping: eraser patches, long streaks, faint cloth swirls and low dust drifts in `surface`, with a rare fleck of `muted`.** Small drawn marks between sections and in the margins read as missing icons, and some arrows pointed at controls; wiping is what makes a board look used and never competes with the content. Slots are 48 px, about one in five is left alone and a few get two marks, so it is uneven; each slot has its own seed, so it never tiles and the page can grow without moving anything.
- **Two or three large motifs, at fixed places on the page (CSS px from the top), only where the margin is at least 48 virtual px wide.** A crooked cake with a dashed wrong cut and three overlapping arcs, in dry chalk (every fifth pixel missing) with an eraser sweep across a third of each, so they stay clearly dimmer than body text. Fixed page positions keep them still when the content below changes; at 1366 px and on phones there are none.
- **Dust drifts are low slanting smears, not clouds.** Round clouds of specks read as dotted discs.
- **Nothing is drawn in the margins from 48 px above "What's the next cake?" down to the ledge.** The invitation gets a quiet area; its heading takes the yellow of the other names, and its section a little more room before the footer.
- **Party: "3 to 8 friends. One TV. Everyone plays on their phone."** As the brief asks; the card no longer runs a line longer than the other two.
- **The tally moved in with the result controls and appears from the first win or loss.** Empty YOU and HOST headings in the opening view said nothing; beside "One more cake" (under it on phones) the tally reads as the visit's score. It takes its place at the moment of a decisive cut, invisibly while the result is pending, so it never pushes anything when it shows; an opening dead heat leaves it out. It shows with every later result; while aiming it is hidden with the rest of the result.
- **The phone bubble's band starts at column 30 and its anchor moved up to row 27.** From column 36 the six-pixel tail ended seven stage pixels short of the Host's cheek; the box now also ends above his pointing finger.
- **"The bubble belongs to the Host" is checked by geometry, not by eye alone:** the bubble inside the stage, clear of the cake's columns from the knife's tip to the plate's bottom, taking no pointer, and the tip of its tail (computed from its box, `--tail` and `--tp`) within 2.5 stage pixels of the layout's anchor on the Host.
- **The first outcome of a visit is checked for movement between the cut and the verdict.** The button, the reaction and "How it's scored" must stand at the same place to the pixel, for a first win, a first loss and an opening tie, on a phone and at 1366 x 768.
- **The review captures are taken at device pixel ratio 1, so each picture is exactly its stated viewport size.** The phone checks still run at ratio 2.
- **The phone result capture is scrolled just far enough to show the tally (101 px).** On the first screen of a 360 x 800 phone the result controls start at 777 px; the capture shows what a visitor sees when they look for "One more cake", and says so.

## After the cut (eighth brief)

- **The push of the sixth and seventh briefs was approved and made (c7fb212 to 88aeda7); the public site served it two minutes later.** Ten random cakes were played there and recorded in `docs/verification.md` as seen, losses included.
- **After the cut on a phone, the poster collapses to its logo plate instead of the cake shrinking.** At 360 x 800 the result's controls started at 777 px. Gaps alone could win about 30 px, not the 50 to 100 needed (two-line reactions, the tally under the button); the painting is 153 px, and without it the stage, the panel, the reaction, "One more cake" and the tally all fit (the tally ends at 736).
- **The collapse happens once the verdict is on screen, never at the cut.** Nothing may move between the cut and the verdict; with reduced motion the verdict comes with the cut, so the move waits two frames, never in the same moment as a release.
- **The collapse is a glide and a swap: the page glides up by exactly the painting's height, then switches to the collapsed poster scrolled back by the same amount in one frame.** An instant collapse would jump the scene up 153 px; a plain scroll would have to come back with every new cake. This way the visitor sees one smooth scroll, ends at the top of a shorter page, and later cakes need no movement at all. The swap is measured, not assumed: the plate and the stage stand at the same place in the frames before and after it.
- **The swap only happens where it changes nothing on screen (the painting scrolled out of sight).** If the visitor touches the page during the glide and stops it short, the poster stays whole and the next verdict tries again.
- **If the visitor has scrolled since the cut, the page is left where they put it.** The page follows only when it is still where it was at the cut.
- **On a phone too short even for the collapsed page, it scrolls on by what is missing, and back to the stage when a new cake starts.** The first cake of a visit never scrolls the page.
- **Only the poster with its plate under the picture collapses.** The wide poster (the field beside the picture) has nothing to give up, and at 1366 x 768 and 1920 x 1080 the result is already on the first screen, so nothing moves there at all.
- **The stage keeps its size through the collapse.** The poster's resize normally refits the stage; after the collapse it does not (on a tablet the taller room would otherwise grow the stage after the verdict). A resize of the window still refits.
- **The demo gained two hooks, `onShown` and `onNewCake`; it never scrolls on its own.** Moving the page is the landing page's business (`src/site/follow.ts`); the game can choose differently.
- **This replaces the seventh brief's phone capture scrolled by hand (101 px).** The phone captures are now taken exactly as the page leaves them.
- **Eraser patches are dust laid in short runs along the wipe, never a filled shape.** Densest at the head where the eraser pressed, at most 55 % covered there, thinning to single pixels at uneven edges, in bands along the stroke, trailing off narrower and fainter in the wipe's direction; never three pixels deep, so no solid chip forms. Built like the dust drifts and streaks, which already read right.
- **The cake motif to the right of the stage is replaced by a loose spiral** (this replaces "a crooked cake with a dashed wrong cut" in the seventh brief). The cake's outline was straight segments and its cut regular dashes, which read as a diagram. The spiral is one chalk line with uneven pressure (a second pixel where it pressed) and dry gaps at irregular places, its turns drifting off centre so no turn sits inside another like a ring. Its partial wipe is the patches' eraser pass (rubbing out most of the line where it pressed, leaving its dust), not a straight-edged band. The arcs on the left keep their look, as the model named in the brief.
- **The stage's band spans the column to the outer edges of the poster's and the cards' rings.** From 720 px the scene takes the cards' right-hand margin so the stage centres in the band exactly. On a phone narrower than the stage, the stage covers the band and runs edge to edge as before; between 396 and 719 px the stage stays centred on the screen, 2 px right of the column's centre (the cards' shadow sits on the right).
- **The ledge has no dark underside, and the footer stands at the bottom of the window when the page is shorter.** The underside was a 1-pixel outline row (3 px at 3x) that read as a black strip; below the wood the board's green now shows to the edge.

## Painted show
The landing is a painted studio with a code-drawn task. Painted layers including the cake,
brand images and studio are exempt from the 16-color limit. Keep Jersey 10 for headings and
numerals. Presenter in code is HOST here because he competes. Props belong to their game.
Only the loser wears the cap. The D in the logo is the brand exception.
- Preserve full registration and pack the phone loser, eyebrow and gavel into the same flat header file so phones never fetch cast layers. Retire the poster with its last use in P4.
- Use one responsive studio canvas and a separate cake canvas. Vendor the game painting and geometry with local imports so the scored mask drives the picture offline.
- Roll the opponent once at cake creation. Keep the existing bands and reduce excellent rolls to 12 percent. Benchmark floor midpoint, nearest halfway and offsets toward midpoint.

- Use complementary tenths computed from the smaller share. Keep exact comparisons and explain apparent ties before rounding.
- Keep the tallies in memory, switching to figures after fifteen on either side to avoid growing the result.
- Collapse the header only at the verdict. The phone crop keeps the entire face and D visible.

## Depth and responsive framing

- Move room and foreground on scroll only. Keep the controls and cast in document coordinates.
- Cap the opening height on tall windows and place portraits behind a solid brass-edged desk so their lower edges never float.
- Use the existing registered camera feed in the closing scene. Phones fetch one additional flat audience crop only when the invitation enters view.
- Redraw the mode symbols, restore the star dividers and add a local return link. Keep the invitation wording.
- Larger fruit, cream swirls and gilded porcelain echo the warmer stage lighting. Only the original mask contributes to score.

## Scroll opening experiment

- Lead with the logo. The first 46% of a stage height brings up the balance and then the cake. Another 19% keeps the game framed through the end of a wheel step.
- Use native sticky positioning and measured scroll progress. No wheel interception, timer or pointer-driven scenery. Reverse freely until cutting. Keep the verdict visible after the cut and restart at the cake.
- A click or keyboard activation skips to the game. Reduced motion, very short screens and tall desktop portraits start at the playable frame to avoid extra travel and empty space.
- Keep the phone artwork in one file with a separately positioned wordmark in the sheet. Reveal the code-drawn scale before the cake and keep the original weighing sequence after cutting.

## First-play review

- Phones below 720 px open at the cake. Bake the logo back into the single phone header to save bytes.
- Let a click anywhere in the desktop opening advance to the game. After 160 ms of scroll inactivity beyond half the reveal, settle into the playable frame. Leave scrolling beyond the stage alone.
- Preload the six opening layers from the document. Load the four reaction assets at low priority once the first shot can draw, so late reactions cannot hold it up.
- The verdict scale uses a consistent 4:3 drawing surface. Fit both pieces at the same scale and seat each at its own lowest occupied row. Label the chalk tally WINS THIS VISIT.
