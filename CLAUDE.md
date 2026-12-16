# Dunce Derby landing page and graphic profile

Public landing page for Dunce Derby (duncederby.com), a pack of tiny browser games in the making
(solo, party on one TV, or against your own chat), with the playable cake. More importantly, this repository is where the game's **graphic
profile** is defined and tested before the game is built in a separate repository. Everything
under `src/profile/` and `src/half-baked/` is meant to be copied into the game unchanged, so it
must stay free of landing-page-specific code (that goes in `src/site/`).

The repository is **public**. Never commit secrets, tokens, `.env` files or private hostnames.

Game rules to keep straight in any copy: the match format is **not decided** (no round counts, no
"first to N", no "Host X-Y Chat" score in public copy or specimens; use neutral labels such as "Host
loses"). The score display stays a UI primitive with sample numbers. The host can be exactly right.
ROTTED belongs to a lost match only, never to a single cut.

## Commands

| Command | What it does |
|---------|--------------|
| `npm install` | Install dependencies (Node 22+). |
| `npm run dev` | Dev server on http://localhost:5173, also reachable from other devices on the LAN. |
| `npm test` | Unit tests (Vitest), once. `npm run test:watch` keeps watching. |
| `npm run build` | Type check, then production build into `dist/`. |
| `npm run preview` | Serve `dist/` on http://localhost:4173 (also on the LAN). |
| `npm run check:dist` | After a build: no third-party references, no color outside the palettes, generated images in the default palette. |
| `npm run verify:browser -- <url>` | Headless Edge/Chrome checks against a running build (routes, palettes per page, touch/keyboard demo, Host loses, capture view, 320 px). Default URL http://localhost:8080. Output in `.verify/`. |
| `npm run sprites:sheet -- <out.png> [scale]` | Every sprite in all three palettes on one PNG, for review. |
| `npm run cover:import` | Re-import the social preview cover from `docs/reference/` into `assets/social/cover-1200x630.png` (pixels only). Only needed when the cover changes. |
| `npm run poster:import` | Re-import the landing page's poster (desktop and phone crops, AVIF and JPEG) from `docs/reference/dunce_derby_cover_v2.png` into `assets/poster/`. Needs Python 3 with Pillow 11.3+. Only needed when the cover or a crop changes. |
| `npm run cast:import` | Re-import the Host and the Judge from `docs/reference/sprites/` (Chalkboard PNGs) into `src/profile/sprites/art/cast.ts`. Only needed when the source art changes. |
| `npm run palettes:write` | Regenerate `assets/palettes/*.hex` and `*.gpl` after changing a palette. |
| `node --experimental-strip-types scripts/write-sprite-table.ts` | Regenerate the sprite table in the docs after changing a sprite's size. |
| `docker compose up -d --build` | Production image (nginx) on http://localhost:8080 (`LANDING_PORT` to change). |

Deploy: Portainer stack from this Git repository, see README.md.

## Where things live

| Path | Contents |
|------|----------|
| `index.html` | Landing page (`/`). |
| `styleguide/index.html` | Style guide (`/styleguide/`). |
| `styleguide/capture/index.html` | 1280x720 capture view (`/styleguide/capture/`). |
| `docs/graphic-profile.md` | **The graphic profile.** Single source of truth; copied unchanged to the game. |
| `src/profile/palettes.ts` | The three 16-color palettes, roles and aliases. The only place hex values may appear. |
| `src/profile/fonts.ts` | The three pixel fonts, native sizes, licenses, type scale. |
| `src/profile/defaults.ts` | Default palette and font (one obvious place), and the source palette for replacement PNGs. |
| `src/profile/tokens.ts` | Generates the CSS custom properties and the boot script. |
| `src/profile/theme.ts` | Runtime palette/font switching via `data-palette` / `data-font` and `?palette=` / `?font=`. |
| `src/profile/pixel-stage.ts` | Whole-number scaled canvas stage (`chooseScale` is unit tested). |
| `src/profile/pixel-text.ts`, `stage-ui.ts` | Text and the score badge on stages. |
| `src/profile/motion.ts` | Motion rules: whole-pixel tweens, timings, reduced motion. |
| `src/profile/sprites/` | Grid format, manifest, art, viewer avatars, PNG override validation. |
| `src/profile/scenes/host-loses.ts` | The "Host loses" sequence (cap drop, ROTTED stamp). |
| `src/profile/css/` | `base.css` (reset, type) and `ui.css` (button, panel, badge, score, stamp). |
| `src/profile/vite/` | Vite plugin: token CSS, boot script, sprite overrides, favicon and social image. |
| `src/half-baked/` | The first mini-game: cake generator, `judgeCut` scoring, reaction lines, renderer, scene, demo. |
| `src/site/` | Landing page, style guide and capture view scripts and layout. Not part of the profile. |
| `src/site/content/modes.ts` | "Three ways to play": the mode cards. Set `destination` to turn "Coming" into a "Play <name>" link. |
| `src/site/content/games.ts` | "What would you make them play?": name, line, status and icon per game. Add an entry to add a game. |
| `src/site/game-icons.ts` | The 16 x 16 pixel icons the game list refers to (a new game may reuse one). |
| `src/site/vite/landing-content.ts` | Renders the content files into `index.html` at build time (`<!-- landing:... -->`). |
| `src/site/social.ts`, `assets/social/` | The social preview: the committed cover illustration (painted, exempt from the palette check). |
| `src/site/poster.ts`, `assets/poster/`, `scripts/import-poster.py` | The poster at the top of the landing page: the painted cover's crops and their manifest (exempt from the palette check by hash). |
| `src/half-baked/host.ts`, `duel.ts` | The Host's cut per cake and the duel's verdict and texts. |
| `src/site/board.ts`, `chalk.ts`, `tally.ts`, `poster-art.ts` | The used chalkboard (margins, ledge), the visit's tally, the poster's pins and tape. Landing only. |
| `src/site/follow.ts` | After the cut on a short screen: the result glides into view and the poster keeps only its logo plate. Landing only. |
| `src/profile/sprites/art/cast-poses.ts` | The cast's poses (patches on the imported grids) and the cap the Host wears. |
| `src/profile/sprites/art/cast.ts` | The Host and the Judge, imported from Chalkboard PNGs (`npm run cast:import`). |
| `assets/sprites/` | Optional hand-made PNGs that replace placeholders (validated at build time). |
| `assets/palettes/` | Palette files for drawing tools (generated). |
| `scripts/` | `check-dist.ts`, `verify-browser.mjs`, `lib/cdp.mjs` (headless browser driver), generators. |
| `Dockerfile`, `nginx/`, `docker-compose.yml` | Production image and stack. |
| `decisions.md` | Every decision not dictated by a brief, with a one-line reason. |
| `plan.md` | Work items and their status. |

## Rules that must hold

- Colors: only the 16 colors of the active palette, everywhere (CSS, canvas, generated images).
  CSS uses `var(--c-<role>)` or `var(--c-<alias>)`, `transparent` or `currentColor`; never a literal.
  Canvas code resolves roles through the palette. Nothing fades (alpha creates new colors).
  The exceptions are painted art only: the social preview cover (never on a page) and the
  landing page's poster files (`assets/poster/`); `check:dist` exempts exactly those files, by
  their committed bytes. The landing page is always Chalkboard.
- On the landing page the cap is the logo's, and the Host's only after he loses a duel (he wears
  it until the next cake). Nobody else ever wears it, and it is never decoration.
- Type: only the `--fs-*` / `--lh-*` steps; they are whole multiples of the font's native size.
- Pixel art: whole-number scaling only, nearest-neighbor, no free rotation of sprites.
- What you see is what is scored: the visible cake silhouette is exactly the scored pixel set.
- All artwork must be original. Third-party fonts are permitted under their verified open licenses.
- No requests to third parties at runtime, no cookies, no localStorage.
- Static site only: no backend, no forms that submit anywhere.

## Working agreements

- Commit after each completed work item in `plan.md`; keep `decisions.md`, `plan.md` and
  `docs/graphic-profile.md` current. Commit messages go through a file (`git commit -F`).
- Never stop inside a work item; finish it or do not start it.
- Check visual changes in a real browser (`scripts/lib/cdp.mjs`), not only with tests.

## Painted show
The landing is a painted studio with a code-drawn task. Painted layers including the cake,
brand images and studio are exempt from the 16-color limit. Keep Jersey 10 for headings and
numerals. Presenter in code is HOST here because he competes. Props belong to their game.
Only the loser wears the cap. The D in the logo is the brand exception.
