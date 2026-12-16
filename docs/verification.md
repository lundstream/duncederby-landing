# Verification record

What was checked, how, and what is still unverified. Latest run: 2026-12-11 (after the cut, eighth
brief). **Local only: the eighth brief has not been pushed**; the public site serves 88aeda7.

## How to repeat it

```sh
npm test                                   # 1135 unit tests
npm run build && npm run check:dist        # build output: hosts, colors, file types, images, cast, cover, poster
docker compose up -d --build               # production image (nginx), healthcheck must turn healthy
npm run verify:browser -- http://localhost:8080   # 152 checks in headless Edge/Chrome, pictures in .verify/
```

## After the cut (eighth brief), local production image

Headless Edge against the production Docker image built from the working tree (`LANDING_PORT=8089`):
152 of 152 checks passed, plus 1135 unit tests and a clean `check:dist`.

| Area | What was done | Result |
|------|---------------|--------|
| The phone after the cut | A first win (cake 4, column 46), a first loss (4242, 40) and an opening tie (45, 42) by touch at 360 x 800, looked at as the comparison starts, as the weighing starts and just before the verdict, then after it | Nothing moves before the verdict (the button at 777 to 821 and the page at 0 in every look). After it, without scrolling by hand: the poster down to its plate, the stage 174 to 590, the panel 183 to 285, the reaction 598 to 618, "One more cake" 624 to 668, the tally 680 to 736 (win and loss) |
| The glide and the swap | Every frame logged in the page from the cut | No scroll before the panel shows; then 12 frames of glide to 153 px, and in the next frame the collapsed poster at scroll 0 with the plate (18) and the stage (174) where they were. Reduced motion: no glide frame, the page put there at once, everything on screen |
| A new cake after that | "One more cake" tapped where it stands | The page does not move (scroll 0 to 0); the knife to the plate at 324 to 568, "Drag to aim. Release to cut." at 598 to 622 |
| Touch | Drag both ways, release | The page did not move while aiming or at the release; the cut lands at the finger's last column |
| 1366 x 768 | The same three outcomes by mouse, and keyboard with and without reduced motion | Nothing moves at all, before or after the verdict; the poster stays whole; the panel, the reaction, the button and the tally on the first screen |
| The stage's band | Its edges against the poster frame and the cards | 75 to 1287 at 1366 and 352 to 1564 at 1920, exactly the rings' outer edges, in the stage's color, as tall as the stage, the stage 0 px off its centre. At 412 px: 16 to 392, the stage 2 px off centre (centred on the screen). At 360 px the stage (0 to 360) covers it |
| The board | Every pixel of both margins at 1920 x 1080; unit tests on single marks | Only the lighter board green and chalk dust; nothing beside the invitation. Patches: never a 3 x 3 block, under 28 % covered overall, sparser at the edges, one end at least 1.5 times denser than the other in 34 or more of 40. A hand-drawn line: at least four different stretch lengths between dry gaps, thicker in places only |
| The bottom edge | The last 40 px of the page, read pixel by pixel | 1920 x 1080 and a 1280 x 3200 window (taller than the page): the ledge's wood, then 6 px of board green to the edge; 360 x 800: 4 px. The footer ends the page, or the window when that is taller |

Captures for review in `.verify/`, at their stated viewport sizes (device pixel ratio 1), as the
page leaves them: `landing-1920-full-page.png` (before the cut), `landing-360-result.png` (cake
4242, column 40, by touch: the visitor loses), `landing-360-win.png` (cake 4, column 46, by touch:
the visitor wins, the Host in the cap) and `landing-1366-result.png` (cake 4, column 46: the Host
in the cap).

### Not verified in this run

- **How the glide feels on a real phone.** Headless Chrome's smooth scroll took 12 frames (about
  200 ms); Safari and Firefox pace it differently. The swap waits until the page has stopped, so
  only the duration changes.
- **Safari's scroll anchoring and its address bar.** A phone whose toolbar collapses while the page
  glides has a viewport that changes height mid-glide; the swap needs the painting out of sight,
  not an exact height, but this was not tried on a device.
- **How dim the new patches look on a real display**, judged only from screenshots.
- **The public site.** Not pushed.

## The public site after the push (2026-12-11)

`main` was pushed (c7fb212 to 88aeda7) at 20:58 UTC. Polling https://duncederby.com/ every 30
seconds, the new page (the poster and "Inside the pack") was served from 21:00:49 UTC, two minutes
after the push.

Ten random cakes were played on the public site in headless Edge, no `?cake=` seeds: five at
1366 x 768 by mouse and five at 360 x 800 by touch, alternating a cut at the centre of the cake's
width and a cut 15 % in from its left edge. What the page showed:

| # | Size | Cut | You | Host | Verdict | Reaction | Tally after |
|---|------|-----|-----|------|---------|----------|-------------|
| 1 | 1366 | centre | 44 / 56 | 51 / 49 | The cap is yours. | Fair-ish. Someone gets the bigger slice and pretends not to notice. | You 0, Host 1 |
| 2 | 1366 | edge | 6 / 94 | 48 / 52 | The cap is yours. | That is not a half. That is a suggestion. | You 0, Host 2 |
| 3 | 1366 | centre | 58 / 42 | 49 / 51 | The cap is yours. | You aimed for the middle and found its neighbor. | You 0, Host 3 |
| 4 | 1366 | edge | 11 / 89 | 52 / 48 | The cap is yours. | Geometry was optional, apparently. | You 0, Host 4 |
| 5 | 1366 | centre | 45 / 55 | 51 / 49 | The cap is yours. | Fair-ish. Someone gets the bigger slice and pretends not to notice. | You 0, Host 5 |
| 6 | 360 | centre | 61 / 39 | 56 / 44 | The cap is yours. | Somewhere, a knife is disappointed in you. | You 0, Host 1 |
| 7 | 360 | edge | 9 / 91 | 55 / 45 | The cap is yours. | Geometry was optional, apparently. | You 0, Host 2 |
| 8 | 360 | centre | 46 / 54 | 47 / 53 | The cap is yours. | You aimed for the middle and found its neighbor. | You 0, Host 3 |
| 9 | 360 | edge | 13 / 87 | 48 / 52 | The cap is yours. | Geometry was optional, apparently. | You 0, Host 4 |
| 10 | 360 | centre | 58 / 42 | 46 / 54 | The cap is yours. | The scale noticed. It always does. | You 0, Host 5 |

- **The visitor lost all ten.** The edge cuts lost as intended. All five centre cuts lost too: the
  middle of a lopsided cake's width is not the line that halves its area, and those cuts were 4 to
  11 points off even, while the Host was within 6 points on every cake. So the Host losing and
  wearing the cap was **not seen on the public site**; it was seen only on the local build (cake 4,
  column 46). Whether a person aiming by eye wins often enough is a question for play, not for
  this record.
- Both visits opened with "Mine's dead center."; later cakes showed "Perfect. Obviously." and
  "Watch and learn.". The tally counted Host 1 to 5 beside the button (under it on the phone),
  and the panel, the verdict and the reaction agreed on every cake.
- **On the phone, "One more cake" was cut off at the bottom of the first screen after every cut**
  (its top at 777 of 800 px), and the tally was below the screen; each time the page had to be
  scrolled by hand to reach them. This is the first item of the eighth brief.
- Each visit made 11 requests, all to duncederby.com; no requests to other hosts, no script
  errors.

Not verified on the public site: a win, a tie, the keyboard, reduced motion, other browsers and
real devices (the run above is headless Edge with emulated touch).

## Second look (seventh brief), local production image

Headless Edge against the production Docker image built from the working tree (`LANDING_PORT=8089`):
134 of 134 checks passed, plus 1124 unit tests and a clean `check:dist`. Every first-screen
measurement is taken after `document.fonts.ready` and after the poster has loaded and decoded.

| Area | What was done | Result |
|------|---------------|--------|
| First playable view | From the top, never scrolled | 1920 x 1080: poster 34 %, headline 398 to 474, cake 617 to 845, knife and plate 581 to 878, "Move to aim. Click to cut." 934 to 982 (stage 3x). 1366 x 768: poster 35 %, headline 298 to 355, cake 453 to 605, knife and plate 429 to 627, instruction 667 to 715 (2x). 360 x 800 (touch): poster 14 to 263, headline 281 to 319, cake 543 to 695, knife and plate 519 to 717, "Drag to aim. Release to cut." 751 to 775 |
| Poster and cards | Outer edges measured | The frame matches the row of mode cards to the pixel: 77 to 1285 (1366), 354 to 1562 (1920), 18 to 338 (360). Wide: the logo, tagline and status in the field left of the picture, tops aligned |
| The bubble | Its box, the stage, the tail's tip and the playing area | Inside the stage at all three sizes, clear of the cake's columns from the knife's tip to the plate's bottom, `pointer-events: none`; the tail's tip 0.0 stage px (wide) and 1.0 stage px (phone) from its anchor on the Host. The first cake says "Mine's dead center." |
| First outcomes | A first win (cake 4, column 46), a first loss (4242, 40), an opening tie (45, 42), each at 1366 x 768 by mouse and 360 x 800 by touch | Nothing moves between the cut and the verdict (the button, the reaction and "How it's scored" at the same place to the pixel); no tally in the opening view; after the win "You 1, Host 0.", after the loss "You 0, Host 1.", beside the button (under it on phones), not overlapping it, its row not overflowing; the opening tie shows "Dead heat." and no tally; the result panel never overlaps the Host |
| Keyboard, 1366 x 768 | Skip link, stage, 46 arrows, Enter, normal and reduced motion | Rings at every stop; focus on "One more cake" in view; the panel, the reaction and the tally ("You 1, Host 0.") on screen, also under reduced motion where the final state is there at once |
| Touch, 360 x 800 | Drag both ways, release, tap "One more cake" | As before; the panel in the band is on the first screen and agrees |
| The board | Every pixel of both margin canvases at 1920 x 1080 | Only the lighter board green (120,704 px) and chalk dust (5,920 px); no pixel from 40 px above the invitation down to the ledge; no marks between sections; no board mark under any text; on phones no margins at all. "What's the next cake?" is yellow (`primary`) |
| Everything else | As in the run below | Routes, palettes, the duel fixtures, the Host's cut, per-column cake pixels, the tally over three cakes, the modes (Party's new line), the games, the link preview, Host loses, the capture view, 320 px |

Captures for review, in `.verify/`, at their stated viewport sizes (device pixel ratio 1):
`landing-1920-full-page.png` (before the cut), `landing-1366-top.png` and `landing-360-top.png`
(the top before the cut, uncropped), `landing-1366-result.png` (cake 4, column 46: the Host
loses and wears the cap) and `landing-360-result.png` (cake 4242, column 40: the visitor loses).
On the phone the result controls start 777 px down on the first screen, so that capture is taken
scrolled 101 px, as a visitor sees "One more cake" and the tally under the Judge's outcome.

### Not verified in this run

- **What a person sees on a real phone or screen.** Everything above is headless Chromium with
  emulated touch; how readable the body-size bubble text is at 2x on a real laptop, and how dim the
  wiping looks on a real display, were judged only from screenshots.
- **The public site.** Not deployed at the time; see the section above.
- **Firefox and Safari, screen readers, real zoom, tablets, a real stream**, as listed under "Not
  verified" below.

## The moment (sixth brief), local production image

### Checked in a real browser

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

### Checked without a browser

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

## Painted landing, local production build

Seed 4, DPR 1, CSS mask and cold Resource Timing bytes including navigation, cache cleared per size.

| Viewport | Original | Painted | Bytes |
|---|---|---|---|
| 1920x1080 | 303x240 | 471.3x373.3 | 471668 |
| 1366x768 | 202x160 | 336.7x266.7 | 471668 |
| 1280x720 | 202x160 | 303x240 | 471668 |
| 360x800 | 202x160 | 269.3x213.3 | 83052 |
| 360x640 | 202x160 | 235.7x186.7 | 83052 |

At DPR 2, 360x700, one flattened header and 127215 bytes. Captures under .verify/painted-landing.
The browser pass exercises normal and reduced motion, inputs, tally, reload, WebP fallback,
blocked art and a width sweep. A separate touch run won ten successive seeds 1 through 10
with best cuts. Local Chromium emulation only. No physical devices or deployment tested.
A clean index export used the installed dependencies and no reference files. Two optional
sprite source comparisons skip there and pass in the original checkout.

Seeds 1 through 10000 in scripts/simulate.mjs. Counts are visitor wins, draws, losses.

| Strategy | Original | Painted |
|---|---|---|
| Midpoint | 2778 / 595 / 6627 | 2908 / 609 / 6483 |
| Halfway | 5905 / 887 / 3208 | 6114 / 909 / 2977 |
| Two columns | 6419 / 953 / 2628 | 6642 / 983 / 2375 |
| Four columns | 2686 / 994 / 6320 | 2815 / 1013 / 6172 |
| Best | 8896 / 1104 / 0 | 9121 / 879 / 0 |

### Painted depth review

The updated cold totals are 473865 bytes on all three desktop sizes, 85249 on both
360 px phones at DPR 1 and 129412 at 360x700 DPR 2. Cake dimensions unchanged.
Checked 1335x2286, 720x1080 and 1920x740, scroll offsets and reduced motion,
the closing feed and the return link. Local Chromium emulation only.

### Scroll opening experiment

Cold totals including navigation are 492468 bytes on desktop, 92137 on the 360 px phones
at DPR 1 and 146957 at DPR 2. The cake keeps the previous dimensions. On each primary
viewport capture intro, scale, playable, win and loss. Verify the logo shrinks and restores,
the landing link skips to the game, touch scrolling never submits a cut, and the animated
verdict leaves the cake stable. The full-page still uses reduced motion to show the game.

### First-play review

Local production preview in Chromium. At 1366x768, stopping at 300 CSS px settled into a fully playable cake with the instruction below it. A click on the presenter opened play without cutting. Phones at 360x640, 360x800 and 360x700 DPR 2 started at the playable cake without scrolling. The studio also appeared with reaction assets blocked.

Cold totals were 493009 bytes desktop, 87551 bytes phone DPR 1 and 131714 bytes phone DPR 2.
On a simulated 2 Mbit/s connection with 80 ms latency and cache disabled, the first painted frame at 1366x768 took 2322, 2306 and 2332 ms on ad3e4c8 versus 1611, 1604 and 1588 ms after the change. These measurements compare local builds, not the live server or a physical phone.
