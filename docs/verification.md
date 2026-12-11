# Verification record

What was checked, how, and what is still unverified. Latest run: 2026-12-11 (design review,
fourth brief).

## How to repeat it

```sh
npm test                                   # 619 unit tests
npm run build && npm run check:dist        # build output: hosts, colors, file types, generated images
docker compose up -d --build               # production image (nginx), healthcheck must turn healthy
npm run verify:browser -- http://localhost:8080   # 86 checks in headless Edge/Chrome, pictures in .verify/
```

## Checked in a real browser

Headless Microsoft Edge (Chromium) driven over the DevTools protocol (`scripts/verify-browser.mjs`),
against the production Docker image (nginx:alpine serving the built files with the real headers and
Content-Security-Policy). 86 of 86 checks passed.

| Area | What was done | Result |
|------|---------------|--------|
| Routes | `/`, `/styleguide/` and `/styleguide/capture/` opened directly by URL | All load, no console errors, no CSP violations, no request to any other host |
| Palettes | Each page in Chalkboard, Party Paper and Arcade Night: every pixel of every canvas read back | Only the active palette's 16 colors |
| Authored UI colors | Same pages, all text made transparent (so the browser's text anti-aliasing is excluded), full-page screenshots | Every remaining pixel is a color of the active palette |
| Opening, three sizes | `/` at 360 x 800 (touch emulation, device pixel ratio 2), 1366 x 768 and 1920 x 1080 (mouse), from the top of the page, never scrolled | The headline, the whole cake and the aiming line (knife to plate) are on the first screen; on wide screens the text is left of the cake; exactly one instruction is shown, right under the stage, with the text for touch or mouse |
| Result, three sizes x three cuts | At each size: an ordinary bad cut (31 / 69), an unequal cut that rounds to 50/50 and an exact one, on fixed cakes | The scale, the split, the reaction line and an enabled "One more cake" are on screen together without scrolling; the split, the tilt and the counts behind "How it's scored" agree; the scale reaches its final step at least 400 ms before any number appears (measured every frame) |
| "How it's scored" | 1366 x 768, after the ordinary cut: click the disclosure | Closed at first; opens to the heavier side and the counts, nothing above it moves |
| Reduced motion | `prefers-reduced-motion: reduce`, cut with the mouse | The final tilt and the result appear on the first frame after the cut |
| Touch, 360 x 800 | From the top of the page: touch the cake, drag right then left, release | The cut follows the finger both ways; nothing is cut before release; release cuts at the last finger position; the page does not scroll by itself |
| Keyboard only | Tab to "Skip to the cake", Enter, Tab to the stage, arrows and Shift+arrow, Enter, then Enter on "One more cake" | The keyboard instruction appears only with keyboard focus on the stage; arrows move 1 column, Shift+arrow 5; the live region holds the whole result in one sentence as soon as Enter cuts; focus moves to "One more cake" and back to the stage with a new cake |
| Host loses | Style guide, normal motion: Replay, frames at the start, mid-drop and the end. Reduced motion: page opened with `prefers-reduced-motion: reduce` | Freezes without cap and stamp, the cap drops, the stamp lands, the "Host loses" label stays drawn. Reduced motion shows the end state at once |
| Capture view | `/styleguide/capture/` at a 1400 x 900 viewport, device pixel ratio 1 | The canvas is exactly 1280 x 720 CSS px and 1280 x 720 device px in the top-left corner, flagged pixel-exact; every pixel of the capture is a palette color |
| Narrow screens | `/` and `/styleguide/` at 320 CSS px | No horizontal page overflow; the host scene is shown at 1x (never downscaled) |
| The built image | File list of the served directory in the running container | Only the site's own files; no reference photo or sound sketch |

Screenshots (first screen, before and after each cut at 360 x 800, the touch aim, the Host loses
frames and the capture) are written to `.verify/` (not committed).

## The cake, judged by eye

A real seeded cake (seed 4242) before and after a bad cut at 360 x 800, and the stage sampled at
one device pixel per virtual pixel (the cake about 100 px across), compared with the reference
picture the look was drawn from (not in the repository):

- Before the cut it reads as a frosted cake on a plate: pale icing, a brown crust edge, a piped
  border along one side and a red berry cluster. At phone size the three berries and their leaves
  are visible; at 1x the cluster reads as a red dot with a green fleck, not as three berries.
- After the cut the pieces read as halves of a layer cake: the stripes along the cut (sponge, jam,
  sponge, icing) carry it even at 1x. They are flatter than the reference, which shows the face
  with more depth.
- Compared with the reference, the piped blobs are smaller and, in Chalkboard, a stronger yellow;
  the berries are smaller. The thick front edge and the level scale with floating pieces were left
  out on purpose.

## Checked without a browser

- Unit tests: palette contrast and distinctness (including the cake's own neighbors), docs in sync
  with the code, type scale on whole multiples, scale selection, cake determinism, connectivity,
  holes, the great-cut guarantee over 200 seeds, pixel counting, rounding, tilt mapping, exact
  equality, the near miss, both edges, the result texts, silhouette equals scored area for the cake
  and both pieces at every cut, crust edge, decorations clear of the edge, one berry cluster, calm
  middle, cut-face layers, shadow clearance, replacement PNG validation, generated images.
- `npm run check:dist` on the build output, including a failure for any file type the site does not
  ship and any path with "reference" in it.
- A replacement PNG with a color outside the source palette stops `vite build` with the file name,
  the color and its position; a valid one is used and the favicon is regenerated from it.

## Not verified

- **Real phones.** Touch was emulated in Chromium. iOS Safari and Android Chrome on real devices
  (touch-action, `100svh`, device pixel ratios such as 2.625, font rendering) were not tried.
- **Other engines.** Firefox and Safari were not tested. `text-wrap: balance` and `pretty` are
  ignored where unsupported (lines then wrap as before).
- **Real browser zoom.** Zoom was approximated by device-scale emulation (ratios 1 and 2) and narrow
  viewports; zooming in a desktop browser was not tested by hand.
- **A real stream.** The capture view is pixel-exact, but no capture through streaming software and a
  platform's video compression was judged.
- **The public site, in this record.** The checks above ran against the production image built
  locally. After a push the public site is only checked by playing one round in a fresh browser
  session (a cut, the result, "One more cake"), not by the full suite.
- **Screen readers.** ARIA roles, labels, values and the live region are set and checked by script,
  but no screen reader was used.
- **Link previews.** The Open Graph tags and the 1200 x 630 image exist; how chat apps and social
  sites render the card was not checked.
- **Phone on the local network.** The dev server listens on all interfaces; opening it from a phone
  was not tried here.
