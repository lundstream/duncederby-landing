# Dunce Derby landing page and graphic profile

Public "coming soon" page for Dunce Derby (duncederby.com), a free browser party game for
streamers and their viewers. More importantly, this repository is where the game's **graphic
profile** is defined and tested before the game is built in a separate repository. Everything
under `src/profile/` and `src/half-baked/` is meant to be copied into the game unchanged, so it
must stay free of landing-page-specific code.

The repository is **public**. Never commit secrets, tokens, `.env` files or private hostnames.

## Commands

| Command | What it does |
|---------|--------------|
| `npm install` | Install dependencies (Node 22+). |
| `npm run dev` | Dev server on http://localhost:5173, also reachable from other devices on the LAN. |
| `npm test` | Unit tests (Vitest), once. `npm run test:watch` keeps watching. |
| `npm run build` | Type check, then production build into `dist/`. |
| `npm run preview` | Serve `dist/` on http://localhost:4173 (also on the LAN). |

## Where things live

| Path | Contents |
|------|----------|
| `index.html` | Landing page (`/`). |
| `styleguide/index.html` | Style guide (`/styleguide/`). |
| `docs/graphic-profile.md` | **The graphic profile.** Single source of truth; copied unchanged to the game. |
| `src/profile/palettes.ts` | The three 16-colour palettes, roles and aliases. The only place hex values may appear. |
| `src/profile/fonts.ts` | The three pixel fonts, native sizes, licences, type scale. |
| `src/profile/defaults.ts` | Default palette and font, and the source palette for replacement PNGs. |
| `src/profile/tokens.ts` | Generates the CSS custom properties and the boot script. |
| `src/profile/theme.ts` | Runtime palette/font switching via `data-palette` / `data-font` and `?palette=` / `?font=`. |
| `src/profile/pixel-stage.ts` | Whole-number scaled canvas stage (`chooseScale` is unit tested). |
| `src/profile/css/` | `base.css` (reset, type) and `ui.css` (button, panel, badge, score, stamp). |
| `src/profile/vite/` | Vite plugin: token CSS, boot script. |
| `src/site/` | Code used only by the landing page and the style guide (layout, page scripts). |
| `scripts/lib/cdp.mjs` | Dependency-free headless Edge/Chrome driver for browser checks. |
| `decisions.md` | Every decision not dictated by the original brief, with a one-line reason. |
| `plan.md` | Work items and their status. |

## Rules that must hold

- Colours: only the 16 colours of the active palette, everywhere (CSS, canvas, generated images).
  CSS uses `var(--c-<role>)` or `var(--c-<alias>)`, `transparent` or `currentColor`; never a literal.
- Type: only the `--fs-*` / `--lh-*` steps; they are whole multiples of the font's native size.
- Pixel art: whole-number scaling only, nearest-neighbour, no free rotation of sprites.
- All artwork must be original. Third-party fonts are permitted under their verified open licenses.
- No requests to third parties at runtime, no cookies, no localStorage.
- Static site only: no backend, no forms that submit anywhere.

## Working agreements

- Commit after each completed work item in `plan.md`; keep `decisions.md` and `plan.md` current.
- Never stop inside a work item; finish it or do not start it.
