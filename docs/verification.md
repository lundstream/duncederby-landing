# Verification record

What was checked, how, and what is still unverified. Latest run: 2026-12-11 (the moment, sixth
brief).

## How to repeat it

```sh
npm test                                   # 1123 unit tests
npm run build && npm run check:dist        # build output: hosts, colors, file types, images, cast, cover, poster
docker compose up -d --build               # production image (nginx), healthcheck must turn healthy
npm run verify:browser -- http://localhost:8080   # 112 checks in headless Edge/Chrome, pictures in .verify/
```

## Checked in a real browser

Headless Microsoft Edge (Chromium) driven over the DevTools protocol (`scripts/verify-browser.mjs`),
against the production Docker image (nginx:alpine serving the built files with the real headers and
Content-Security-Policy, `LANDING_PORT=8089` here). 112 of 112 checks passed. Every measurement of
the first screen is taken after `document.fonts.ready` and after the poster's picture has loaded
and decoded.

| Area | What was done | Result |
|------|---------------|--------|
| Routes | `/`, `/styleguide/` and `/styleguide/capture/` opened directly by URL | All load, no console errors, no CSP violations, no request to any other host |
| Palettes | Every canvas pixel read back in each palette; full-page screenshots with all text transparent and the poster's painting hidden | Only the active palette's 16 colors (Chalkboard on the landing page whatever `?palette=` says); the frame, logo, pins, tape, plates, board marks and ledge all pass |
| First screen, 360 x 800 (touch, DPR 2) | From the top, never scrolled | The poster (12 to 264 px), the headline (276 to 314), the whole cake (538 to 690), the knife and plate (514 to 712) and "Drag to aim. Release to cut." (746 to 770) are all on screen |
| Cold phone load | Requests and Resource Timing of the first visit | Only one poster file, `poster-phone-960.avif` (70 KB). Eleven files, about 121 KB in all: the HTML (3 KB compressed), the scripts and styles (about 33 KB), the Jersey 10 font (13 KB), the poster and the favicon |
| 1366 x 768 and 1920 x 1080 | From the top | Poster 35 % and 41 % of the screen's height (at most 45 %); the cake, the knife and the instruction on the first screen; stage 2x and 3x; only the desktop poster file is fetched (`poster-wide-1000.avif`) |
| The duel, fixed cakes | Cut by mouse at 1366 x 768 (and by touch at 360 x 800 for the win and the loss); the panel, verdict, explanation, status and reaction compared with splits computed in the check from the same pure functions | Visitor win (cake 4, column 46: YOU 48 / 52, HOST 85 / 15): "The Host wears the cap.", the cap's band pixels exactly where the cap rests on his head. Host win (cake 4242, column 40: 42 / 58 against 55 / 45): "The cap is yours.", nothing drawn in the cap's room. Mirrored cuts (cake 45, columns 42 and 50: 45 / 55 against 55 / 45): "Dead heat.", no cap. Identical cuts (cake 1, column 57): one line labelled "YOU + HOST", "Dead heat.". Equal shown splits (cake 1, column 54: 48 / 52 against 52 / 48; cake 2, column 52: 47 / 53 against 53 / 47): the right winner and "Your cut was closer by 52 pixels of imbalance." / "The Host's cut was closer by 38 pixels of imbalance." |
| The sequence | Same cakes | During the comparison both lines (or the one line) and their labels, the Host's finger one pixel lower, the sign still down; after the verdict the sign up and the panel, the scale and (at 1366) the reaction and "One more cake" on screen together |
| The Host's cut | Cake 4242 cut by mouse, touch and keyboard, the knife moved around first | 50 before and after the cut under all three inputs, the value computed here (a near-middle cut) |
| Decoration and score | Cake 4242 on the page, sampled once per virtual pixel | 104 columns, each with exactly the scored number of cake pixels (5899 drawn, 5899 scored) |
| The tally | One visit, cakes 4, 4242 and 45 in order (`?cake=4,4242,45`): a win, a loss, a dead heat | You 1, Host 0; You 1, Host 1; You 1, Host 1. Its text reads "Tally for this visit: You 1, Host 1." |
| "One more cake" mid-reveal | Pressed 300 ms after a winning cut | The next cake in 29 ms; the abandoned cake still counted once (You 1, Host 0) |
| Keyboard only, 1366 x 768 | Tab, Enter on "Skip to the cake", Tab to the stage, Home and 46 arrows, Enter, then Enter on "One more cake"; once with normal motion, once with `prefers-reduced-motion: reduce` | Every stop shows the focus ring; the skip link is the first stop, ahead of the poster, and lands with the headline at the top and the whole stage in view; the keyboard instruction appears only with keyboard focus; the live region gets both splits, the Host's included, and the winner at the moment of the cut; focus moves to "One more cake" in view; under reduced motion the complete final state (the tipped scale, the sign up, the panel, the cap on the Host) is there right after Enter |
| Touch, 360 x 800 | Drag right then left, release, tap "One more cake" | The cut follows the finger both ways and waits for release; the page never scrolls by itself; the panel in the band over the plate is on the first screen and agrees; a new cake with the touch instruction |
| "How it's scored" | After the win at 1366 x 768 | Closed at first; opens to a picture of the cake with both cuts (solid and dashed) and both counts |
| The page | 1366, 1920 and 360 px | "Somebody has to wear the cap." with its one line once, the cards without "Coming", a fixture destination still a real "Play Party" link reached by Tab with a ring; "Inside the pack" in order with bordered small status tags, icons 48 px for 25 px body lines, "Playable here" back to the cake by tap and by keyboard; "What's the next cake?" with one paragraph and no control |
| The board | 1920 x 1080 and 360 x 800 | Doodles in both margins, clear of the content box and of every text; marks in the three gaps; the ledge ends the page. On a phone no margins, only the gaps and the ledge |
| Text near chalk and the painting | 1920 and 360 px | The tagline and the status sit inside a solid `bg` plate (over the painting on a large poster, under it on a phone), chalk white on board green, 12.1:1. No board mark overlaps any text. The duel's own pairings (bubble, panel, labels, tally) are held to AA by `src/site/landing-colors.test.ts` |
| Link preview | `og:image` read and fetched | Still `/social-cover.png`, byte for byte the committed cover, 1200 x 630, with an alt text, not shown on the page |
| Host loses, capture view, 320 px | As before | Cap and stamp land (end state at once under reduced motion); the capture view is exactly 1280 x 720 and palette-only; no horizontal overflow at 320 px, the duel stage never below 1x |

Pictures for review, in `.verify/`: `landing-1920-full-page.png` (the whole page, for the
margins), `landing-360-top.png` and `landing-1366-top.png` (the top before the cut),
`landing-1366-win.png`, `landing-1366-loss.png`, `landing-360-win.png`, `landing-360-loss.png`
(both outcomes), `cut-cake-close-up.png`, `games-section-1366.png`, and the comparison frames
`duel-<cake>-<column>-compare.png`. All were looked at.

## Checked without a browser

- Unit tests (1123): the cast import (the new headset pixels) and the poses (only the finger moves,
  the sign is blank and lifted, the cap meets the hair with a paper-shade edge); the cake (drawn
  silhouette = scored set, per-column counts identical with and without decoration for 200 cakes,
  rosettes all round and evenly spaced, berries away from and not mirrored about the half line,
  the second tone, the cut faces); the Host's cut (fixed per seed, scored like the visitor's, the
  three kinds); the duel (wins, dead heats, mirrored cuts, explanations, sentences); the board
  (quiet tones only, not tiled or mirrored, stable as the page grows, the ledge); the tally; the
  poster files (hashes, budgets, no metadata, the picture markup); the page copy.
- `npm run check:dist`: as before, plus the six poster files identified by their committed hashes
  and within budget (no other photo or painting may ship).
- The Host's cut over seeds 0 to 999: 135 excellent (2 of them exactly 50/50), 702 near the
  middle, 163 embarrassing misses. No human win rate is claimed.

## Not verified

- **Real phones.** Touch was emulated in Chromium. iOS Safari and Android Chrome on real devices
  (touch-action, `100svh`, device pixel ratios such as 2.625, AVIF decoding) were not tried.
- **Other engines.** Firefox and Safari were not tested. Container queries, `text-wrap` and AVIF
  are supported there in current versions; older ones get the JPEG and the plate under the picture.
- **Real browser zoom.** Approximated by device-scale emulation and narrow viewports.
- **Screen readers.** ARIA roles, labels, values and the live region are set and checked by script,
  but no screen reader was used.
- **Tablets.** 768 x 1024 (the tall layout at 3x) was looked at only during the work.
- **A real stream.** The capture view is pixel-exact, but no capture through streaming software was
  judged.
