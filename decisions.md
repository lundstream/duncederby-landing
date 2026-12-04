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

- **16 roles: bg, surface, outline, ink, muted, primary, secondary, accent, success, danger, cake, cake-shade, frosting, plate, paper, paper-shade.** The brief's example roles plus `outline` (sprites need a dark outline even where text is light) and `secondary` (the chat's colour, opposite the host's `primary`).
- **Aliases (`text`, `on-primary`, `focus`, ...) map to roles per palette.** Pairings like "text on red" need light text in one palette and dark in another; aliases do that without a 17th colour.
- **Every palette rule is a unit test:** WCAG AA for every text pairing, 3:1 for focus rings and button boundaries, 3:1 for the scored cake edge (`cake-shade` on `plate`), and at least 0.06 OKLab between any two colours. A palette that breaks a rule cannot be built.
- **Button boundary = fill or border.** In Party Paper the orange fill is close to the cream page, but every button has a dark ink border; WCAG 1.4.11 is met by either.
- **Party Paper's dunce cap is pale blue paper.** White is taken by the cards and cream by the page; a third near-white would fail the distinctness rule.
- **The ROTTED stamp is a filled red label with its own text colour (`on-danger`).** Red text on a dark page cannot reach 3:1 in the dark palettes while staying a strong red; a filled stamp can.
- **Hex values live only in `palettes.ts`; the docs repeat them and a test keeps both in sync.**

## Fonts

- **Jersey 10 replaces Pixelify Sans.** Measured from the outlines, Pixelify Sans has no pixel grid (its "pixels" alternate between 101 and 80 font units), so it can never be crisp, which breaks the type rule. Jersey 10 sits on an exact grid, has real lower case and a sporty "derby" feel. Press Start 2P and Silkscreen stay.
- **Jersey 10's native size is 56/3 px (18.667 px).** One font pixel is 75 of 1400 units; fractional CSS font sizes are fine and keep every glyph pixel on a whole CSS pixel.
- **Latin subset, weight 400 only, `font-synthesis: none`.** The UI is English; synthetic bold smears pixel glyphs.
- **Two type scales per font (below and above 720 CSS px), body never below 16 CSS px.** Pixel fonts only come in whole multiples, so a phone and a desktop need different multiples for headings.

## Tokens and theming

- **CSS tokens are generated from TypeScript into a virtual module (`virtual:profile/tokens.css`).** No drift between CSS and TypeScript is possible.
- **A tiny blocking boot script applies `?palette=`/`?font=` before first paint.** A module script runs too late and the default look would flash; it is a same-origin file because the CSP forbids inline scripts.
- **The UI pixel unit `--u` is 2 CSS px.** It matches one font pixel of body text in the 8 px fonts.
- **Pixel borders are four offset box-shadows.** They leave the corners empty (the notched pixel corner) without images or clip-path, and stay recolourable.

## Pixel stage

- **Stage scale is counted in device pixels, never below 1 CSS px per virtual pixel.** Device pixels keep every virtual pixel an exact square at ratios like 2.625; the 1 CSS px floor is the "no downscaling" rule from R3.
- **Fixed-scale stages report `exact: false` instead of pretending.** A 1x thumbnail on a 150 % display cannot be pixel-exact; the colours stay exact and the page says so.
