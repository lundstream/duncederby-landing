# Verification record

What was checked, how, and what is still unverified. Latest run: 2026-12-11 (playable pitch,
fifth brief).

## How to repeat it

```sh
npm test                                   # 660 unit tests
npm run build && npm run check:dist        # build output: hosts, colors, file types, images, cast, cover
docker compose up -d --build               # production image (nginx), healthcheck must turn healthy
npm run verify:browser -- http://localhost:8080   # 115 checks in headless Edge/Chrome, pictures in .verify/
```

## Checked in a real browser

Headless Microsoft Edge (Chromium) driven over the DevTools protocol (`scripts/verify-browser.mjs`),
against the production Docker image (nginx:alpine serving the built files with the real headers and
Content-Security-Policy). 115 of 115 checks passed.

| Area | What was done | Result |
|------|---------------|--------|
| Routes | `/`, `/styleguide/` and `/styleguide/capture/` opened directly by URL | All load, no console errors, no CSP violations, no request to any other host |
| Palettes | The style guide in Chalkboard, Party Paper and Arcade Night; the landing page with `?palette=` set to each of them: every pixel of every canvas read back | The style guide uses only the active palette's 16 colors; the landing page stays Chalkboard whatever `?palette=` says, and every canvas pixel is a Chalkboard color |
| Authored UI colors | Same pages, all text made transparent (so the browser's text anti-aliasing is excluded), full-page screenshots | Every remaining pixel is a color of the expected palette (Chalkboard on the landing page) |
| Raster artwork | The Host and the Judge sampled once per virtual pixel on the page at 360, 1366 and 1920 px | Exactly the imported sprites in Chalkboard, so nobody wears the cap; the page has 12 canvases (logo, the cast twice, the stage, six icons) and nothing else |
| Opening, three sizes | `/` at 360 x 800 (touch emulation, device pixel ratio 2), 1366 x 768 and 1920 x 1080 (mouse), from the top, never scrolled | Headline, whole cake and aiming line on the first screen; text left of the cake on wide screens; one instruction under the stage for the input in use; "Try one:" on its own line and "cut the cake in half." on one line; nothing reserved under the stage before the cut (the result block is 0 px high, the description follows the instruction by 24 px on a phone) |
| The cast | Same sizes | Phones: the Host and the Judge flank the logo on the first screen. 1366 and 1920: beside the stage at exactly its scale (3x, 4x), standing on its bottom edge, 8 to 9 px from it, the Host on the left pointing at the cake |
| Result, three sizes x three cuts | At each size a visibly poor cut (31 / 69), an unequal cut that rounds to 50/50 and an exact one, on fixed cakes (`?cake=4242`, `1`, `402`) | The scale, the split, the reaction and an enabled "One more cake" are on screen together without scrolling; split, tilt, counts and the reaction's pool agree (terrible lines for 31 / 69, the perfect pool only for equal counts); the scale reaches its final step at least 400 ms before any number appears |
| Touch, 360 x 800 | From the top: touch the cake, drag right then left, release, then tap "One more cake" | The cut follows the finger both ways, nothing is cut before release, the result is on screen and agrees, the tap gives a new cake with the touch instruction back; the page never scrolls by itself |
| Keyboard only, 1366 x 768 | Tab to "Skip to the cake", Enter, Tab to the stage, arrows and Shift+arrow, Enter, then Enter on "One more cake"; once with normal motion, once with `prefers-reduced-motion: reduce` | Every stop (skip link, stage, "One more cake", the stage again) shows the focus ring; the keyboard instruction appears only with keyboard focus; the result is on screen and agrees; under reduced motion the final tilt and the result appear on the first frame after Enter |
| "How it's scored" | 1366 x 768, after the poor cut | Closed at first; opens to the counts, nothing above it moves |
| Mode cards | The shipped page; then a fixture (one destination, one null, one blank) rendered by the build's own function into the live page | Shipped: Solo, Party and Stream, all "Coming", no link or button. Fixture: "Play Party" is a real link to `/party/`, reached by Tab with a visible ring; the others stay "Coming", no empty link |
| Game list | 360 x 800 and 1366 x 768 | Six entries with name, line, status and icon (32 px, 48 px); only "Playable here" is a link; tapping it (phone) or Enter on it (keyboard) returns to the cake with the heading in view |
| Link preview | `og:image` read from the page and fetched | `/social-cover.png`, 200 `image/png`, 1200 x 630 as declared, byte for byte the committed cover, with an alt text; not shown anywhere on the page; `og:title` says the cake is playable now |
| Host loses | Style guide, normal and reduced motion | Freezes without cap and stamp, the cap drops, the stamp lands, "Host loses" stays drawn; reduced motion shows the end state at once |
| Capture view | `/styleguide/capture/` at 1400 x 900, device pixel ratio 1 | Exactly 1280 x 720 CSS px and device px in the top-left corner, pixel-exact, palette colors only |
| Narrow screens | `/` and `/styleguide/` at 320 CSS px | No horizontal page overflow; the host scene at 1x or more |
| The built image | File list of the served directory in the running container | Only the site's own files and `social-cover.png` (the committed cover); no reference photo, sound sketch, source sprite or source cover |

Pictures for review by eye are written to `.verify/` (not committed); the two the brief asks for are
`landing-360-first-screen.png` (the phone opening) and `landing-1366-poor-cut-result.png` (the
desktop result of a visibly poor cut). Both were looked at: the phone opening shows the cast and
logo, the headline, the status, "Try one:" over "cut the cake in half.", the whole cake with the
knife, the instruction and the description, and the next section starts at the bottom edge. The
poor cut reads at a glance: the right pan down, "31 / 69" large, the reaction, "One more cake";
the Host and the Judge stay beside the scale. The exact cut at 360 x 800 reads "Perfect 50/50" over a
level scale.

## Checked without a browser

- Unit tests (660): everything listed in earlier runs, plus the cast import (an off-palette color
  or a partly transparent pixel is rejected with the file and the color; a missing source is named
  and nothing is written; the committed grids equal the source PNGs pixel for pixel when the
  sources are present), the plain plate around every cake (no shadow), the boot script with a
  fixed palette, the mode cards (shipped "Coming", a fixture with a destination, no empty link,
  destination validation), the game list (the six entries, "Playable here" only, a seventh entry
  with a reused icon), the icons (16 x 16, no text or background colors, no isolated pixel), the
  landing-only text pairings in Chalkboard, and the cover (1200 x 630, opaque, image chunks only,
  the source's pixels when present, named only in the metadata).
- `npm run check:dist`: no third-party references, every CSS and JS color a palette color, the
  favicon and touch icon in Chalkboard only, every row of both cast sprites in the bundle, the
  cover exempt only as byte-for-byte the committed file at 1200 x 630 with no metadata chunks, and
  `og:image` pointing at a file of the build with the declared size and an alt text. Swapping
  another PNG into the cover's place makes it fail.
- **Clean checkout.** The committed tree, exported with `git archive` (no `docs/reference/`),
  installs, passes its tests (the three source comparisons skip), builds, and passes `check:dist`;
  its `social-cover.png` has the same SHA-256 as the committed cover and no file name contains
  "reference". The cast, rendered from that build in a browser (style guide sprite cards), has
  exactly the sources' opaque pixel counts (873 and 1054 at 1x).
- `npm run cast:import` with the Judge's source moved away: "Missing source for judge-48:
  docs/reference/sprites/judge_48_chalkboard.png", exit 1, nothing written.

## Checked on the public site

After the push (`90c17b6..f20c355`), the Portainer stack rebuilt and served the new page 151 s later
(polled every 30 s). Then, in headless Edge against https://duncederby.com:

- The headline "Somebody has to wear the cap.", "In the making." and "Try one: cut the cake in
  half."; the sections "Three ways to play" (Solo, Party and Stream, all "Coming"), "What would you
  make them play?" (the six games, "Half Baked: Playable here" first), "Got an idea for one?" with
  its two lines, and the footer; Chalkboard, the cast shown.
- One cake played at 360 x 800 by touch and at 1366 x 768 with the mouse (`?cake=4242`, column
  31): "31 / 69", the scale three steps down on the right, a terrible-band reaction and "One more
  cake", all on screen without scrolling; no errors, no request to another host.
- The preview metadata: `og:image` is https://duncederby.com/social-cover.png, served as
  `image/png`, 1200 x 630 as declared, with the same SHA-256 as the committed cover; `og:title`
  "Dunce Derby: cut the cake in half. Playable now."; no 20-second claim in the page.

The whole suite above was run again from the start before the push, after another session had
closed the verification browsers mid-run; the numbers recorded here are from that rerun.

## Not verified

- **Real phones.** Touch was emulated in Chromium. iOS Safari and Android Chrome on real devices
  (touch-action, `100svh`, device pixel ratios such as 2.625, font rendering) were not tried.
- **Other engines.** Firefox and Safari were not tested. `text-wrap: balance` and `pretty` are
  ignored where unsupported (lines then wrap as before).
- **Real browser zoom.** Zoom was approximated by device-scale emulation and narrow viewports.
- **Screen readers.** ARIA roles, labels, values and the live region are set and checked by script,
  but no screen reader was used.
- **Link previews in real apps.** The metadata and the image were checked; how chat apps and social
  sites render the card (and whether they crop the cover) was not.
- **Tablets.** 768 x 1024 was looked at by eye during the work (cast beside a 2x stage), but is not
  part of the automated suite.
- **A real stream.** The capture view is pixel-exact, but no capture through streaming software was
  judged.
- **The full suite on the public site.** Only the checks listed under "Checked on the public site"
  ran against it; the rest ran against the same build in the local production image.
