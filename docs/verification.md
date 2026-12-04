# Verification record

What was checked, how, and what is still unverified. Latest run: 2026-12-04.

## How to repeat it

```sh
npm test                                   # 374 unit tests
npm run build && npm run check:dist        # build output: hosts, colors, generated images
docker compose up -d --build               # production image (nginx), healthcheck must turn healthy
npm run verify:browser -- http://localhost:8080   # 42 checks in headless Edge/Chrome, pictures in .verify/
```

## Checked in a real browser

Headless Microsoft Edge (Chromium) driven over the DevTools protocol (`scripts/verify-browser.mjs`),
against the production Docker image (nginx:alpine serving the built files with the real headers and
Content-Security-Policy). 42 of 42 checks passed.

| Area | What was done | Result |
|------|---------------|--------|
| Routes | `/`, `/styleguide/` and `/styleguide/capture/` opened directly by URL | All load, no console errors, no CSP violations, no request to any other host |
| Palettes | Each page in Chalkboard, Party Paper and Arcade Night: every pixel of every canvas read back | Only the active palette's 16 colors |
| Authored UI colors | Same pages, all text made transparent (so the browser's text anti-aliasing is excluded), full-page screenshots | Every remaining pixel is a color of the active palette |
| Demo, touch, 360 x 800 | Phone viewport with touch emulation: scroll to the demo, touch the cake, drag right then left, release | The whole stage fits on screen under its heading; the cut follows the finger both ways; nothing is cut before release; release cuts at the last finger position; the canvas and the live region name the heavier side, and the scale tips toward it; "New cake" is offered |
| Demo, keyboard only | Tab to "Skip to the cake", Enter, Tab to the stage, arrows and Shift+arrow, Enter, then Enter on "New cake" | The stage is reached; arrows move 1 column, Shift+arrow 5; Enter cuts; the result agrees with the scale; focus moves to "New cake" and back to the stage with a new cake |
| Demo, mouse | Desktop viewport: move over the cake, click | The cut lands where the pointer was; the result agrees with the scale |
| Host loses | Style guide, normal motion: Replay, frames at the start, mid-drop and the end. Reduced motion: page opened with `prefers-reduced-motion: reduce` | Freezes without cap and stamp, the cap drops, the stamp lands, the "Host loses" label stays drawn. Reduced motion shows the end state at once |
| Capture view | `/styleguide/capture/` at a 1400 x 900 viewport, device pixel ratio 1 | The canvas is exactly 1280 x 720 CSS px and 1280 x 720 device px in the top-left corner, flagged pixel-exact; every pixel of the capture is a palette color |
| Narrow screens | `/` and `/styleguide/` at 320 CSS px | No horizontal page overflow; the host scene is shown at 1x (never downscaled) |
| Headers | `curl` with `Accept-Encoding: gzip` against the container | HTML `no-cache`, hashed assets immutable for a year, gzip, relative redirect `/styleguide` to `/styleguide/`, CSP and security headers on every response, real 404 with the site's page |

Screenshots of the touch aim and result, the Host loses frames and the capture are written to
`.verify/` (not committed).

## Checked without a browser

- Unit tests: palette contrast and distinctness, docs in sync with the code, type scale on whole
  multiples, scale selection, cake determinism, connectivity, holes, the great-cut guarantee over
  200 seeds, pixel counting, rounding, tilt mapping, exact equality, the near miss, both edges,
  silhouette equals scored area, replacement PNG validation, generated images.
- `npm run check:dist` on the build output.
- A replacement PNG with a color outside the source palette stops `vite build` with the file name,
  the color and its position; a valid one is used and the favicon is regenerated from it.

## Not verified

- **Real phones.** Touch was emulated in Chromium. iOS Safari and Android Chrome on real devices
  (touch-action, `100svh`, device pixel ratios such as 2.625, font rendering) were not tried.
- **Other engines.** Firefox and Safari were not tested.
- **Real browser zoom.** Zoom was approximated by device-scale emulation (ratios 1 and 2) and narrow
  viewports; zooming in a desktop browser was not tested by hand.
- **A real stream.** The capture view is pixel-exact, but no capture through streaming software and a
  platform's video compression was judged.
- **HTTPS in production.** The Portainer stack is deployed and was checked over plain HTTP on the
  local network: health, pages and 38 of the 42 browser checks pass; the other 4 only report the
  browser's expected warning that `Cross-Origin-Opener-Policy` is ignored without HTTPS. The site
  behind the HTTPS reverse proxy for the domain has not been checked.
- **Screen readers.** ARIA roles, labels, values and the live region are set and checked by script,
  but no screen reader was used.
- **Link previews.** The Open Graph tags and the 1200 x 630 image exist; how chat apps and social
  sites render the card was not checked.
- **Phone on the local network.** The dev server listens on all interfaces; opening it from a phone
  was not tried here.
