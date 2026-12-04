# Decisions

Every decision that the original brief did not dictate, with a one-line reason. Newest at the bottom of each section.

## Tooling

- **Vite 8, Vitest 5 and TypeScript 7 (latest at the time).** A new repository should start on current majors; Vite 8 builds with Rolldown, so multi-page inputs live under `build.rolldownOptions`.
- **One `tsconfig.json` with both DOM and Node types.** The Vite plugins and build-time image generation share code with the browser, and one config keeps that simple.
- **No `noUncheckedIndexedAccess`.** Pixel code indexes typed arrays in tight loops; the flag would add a guard on every pixel read without catching real bugs there.
- **`pngjs` as the only extra dev dependency.** It is small, pure JavaScript and is used at build time for the favicon, the social image, PNG sprite overrides and the output check; nothing of it ships to the browser.
- **Dev server on port 5173 and preview on 4173, both with `host: true` and `strictPort`.** `host: true` makes the page reachable from a phone on the same network; `strictPort` stops a second copy from silently moving to another port.
- **Mulberry32 for seeded randomness, pinned by a test.** It uses only integer operations, so a seed gives the same cake in every browser; the pinned values make any change to it visible.
