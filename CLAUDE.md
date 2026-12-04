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
| `src/profile/` | The graphic profile: palettes, fonts, pixel stage, sprites, motion. Carried over to the game. |
| `src/site/` | Code used only by the landing page and the style guide. |
| `decisions.md` | Every decision not dictated by the original brief, with a one-line reason. |
| `plan.md` | Work items and their status. |

## Rules that must hold

- Colours: only the 16 colours of the active palette, everywhere (CSS, canvas, generated images).
- Pixel art: whole-number scaling only, nearest-neighbour, no free rotation of sprites.
- No requests to third parties at runtime, no cookies, no localStorage.
- Static site only: no backend, no forms that submit anywhere.

## Working agreements

- Commit after each completed work item in `plan.md`; keep `decisions.md` and `plan.md` current.
- Never stop inside a work item; finish it or do not start it.
