# Plan

Work items with status. Updated after every item.

## Original brief

| # | Item | Status |
|---|------|--------|
| 1 | Scaffold and project memory (Vite + TS, Vitest, scripts, LAN dev server, CLAUDE.md, decisions.md, plan.md) | Done |
| 2 | Graphic profile foundations (docs/graphic-profile.md, three 16-color palettes as tokens, three fonts and type scale, pixel-stage utility, UI primitives) | Done |
| 3 | Placeholder sprites and asset manifest (PNG overrides, favicon and social image generated at build time) | Done |
| 4 | Half Baked playable demo (seeded cake, cut input, pixel scoring, scale reveal, roast lines, tests) | Done |
| 5 | Landing page at `/` | Done |
| 6 | Style guide at `/styleguide/` (switchers, URL parameters, all sections, stream and phone mocks) | Done |
| 7 | Docker and deployment (Dockerfile, nginx config, docker-compose.yml, README) | Done |
| 8 | Verification and report (tests, build, Docker image, third-party and palette checks, push) | Done (374 unit tests, `check:dist` clean, image built and healthy, 42/42 browser checks against the container) |

## Review brief (arrived during item 2)

The review's requirements are built into the original items as they are made (see decisions.md,
"Process"). Each R item is checked, and committed if anything is left, after item 8.

| # | Item | Built in | Status |
|---|------|----------|--------|
| R1 | Numbers, scale and reaction line agree (`judgeCut`, exact 50/50 only, "Almost 50/50", great cut guaranteed, silhouette = scored area) | 4 | Built in item 4, with the requested tests |
| R2 | "Host loses" sequence on the host stage in the style guide (cap drop, ROTTED, score, replay, reduced motion) | 6 | Built in item 6 (24 avatars kept) |
| R3 | 720p test in its own view; host scene at the largest whole scale that fits; 1x thumbnail; no overflow at 320 px | 2, 6 | Built in items 2 and 6 (`/styleguide/capture/`) |
| R4 | Palette rule verifiable after a PNG replacement (source palette, build-time rejection, checks per palette, art rule wording) | 3, 8 | Built in items 3 and 8 (source palette Party Paper, build-time rejection, `check:dist`, per-palette browser checks) |
| R5 | Public copy and page order (new step 3, "Coming soon" in the headline area) | 5 | Built in item 5; both pages searched for "first to three wins" and "how wrong the host was" (none left) |
| R6 | Acceptance checks in a browser and report | 8 | Done: 42/42 browser checks against the Docker image; record and open points in docs/verification.md |

## Neutral copy and deployment (third brief)

| # | Item | Status |
|---|------|--------|
| T1 | Public copy neutral about the match format (step 3, "Host loses" label, no scores in specimens, note in the profile) | Done |
| T2 | Prepare the deployment (find the environment and a free port, site address and port from stack variables) | Done (one Docker environment; a free port chosen; `pull_policy: build` so polling redeploys can build) |
| T3 | Deploy as a Git-based Portainer stack with automatic updates by polling | Done (stack `duncederby-landing`, polling every 5 minutes, container healthy on the first attempt) |
| T4 | Verify the deployed site, README section, report | Done (health, landing page with the neutral step 3, style guide and capture view answer from this machine; README "Deployed with Portainer") |

## Design review (fourth brief)

The result of a bad cut, the tipped scale and the reaction line, gets the room; the logo and the
pixel counts get less.

| # | Item | Status |
|---|------|--------|
| D1 | Two-column opening on wide screens; less empty space above the plate | Done (demo stage 180 x 148 where the scale replaces the plate; 3x at 1366 x 768, 4x at 1920 x 1080, result in view) |
| D2 | Mobile: the cake first, the result where the eye already is (360 x 800, touch) | Done (stage 2x at the top of the first screen; the result replaces the instruction under it; touch cut leaves the page at the top) |
| D3 | Redraw the cake from the reference image (top surface only before the cut, layered cut faces after) | Done (crust, icing, piped stretch, one berry cluster, generated from the seed; cut faces on the pieces; shadow clear of the cake; aliases `icing` and `piping`, no new colors; cake sheet shows the pieces; reference kept out of Git, Docker and the build) |
| D4 | The scale, the numbers and the joke carry the result ("33 / 67", "One more cake", "How it's scored") | Done (scale first, then the split large, the reaction in full color, "One more cake"; counts behind "How it's scored"; one live update for screen readers; browser checks at three sizes for ordinary, near-miss and exact cuts) |
| D5 | One instruction, matched to touch, mouse or keyboard | Done (under the stage at every width; touch, mouse or keyboard text; keyboard help only with keyboard focus; old three-way text removed; browser checks) |
| D6 | Easier small text (line length, spacing, fewer repeated words) | Done (description, instruction and steps at Jersey's lead step, 2x on wide screens; looser line heights; balanced headings, no one-word last lines; repeated sentence cut) |
| D7 | Checks at 360 x 800, 1366 x 768 and 1920 x 1080, deploy, play the live site | Done (86 of 86 browser checks against the production image; phone screenshots judged against the reference; pushed; live site played after the deploy) |

## Playable pitch (fifth brief)

A first-time visitor plays one cake within a minute, sees what a room full of people would do
with it, and thinks of a game to pitch. Item 4 was built first because the opening needs the cast.

| # | Item | Status |
|---|------|--------|
| P4 | Import the cast once (Host and Judge from the Chalkboard PNGs into committed role grids; clean builds without `docs/reference/`) | Done (`npm run cast:import`; off-palette and missing sources reported, nothing written; pixel-for-pixel test against the sources; `check:dist` finds both sprites in the bundle) |
| P1 | The opening as one playable scene (new copy, cast around the demo, no unused space under the stage, wrap fix, no shadow hugging the cake) | Done (cast beside the stage at its scale from 720 px, beside the logo on phones; result room measured, not reserved; "Try one:" on its own line; no shadow; landing fixed to Chalkboard; "How it works" removed; 89/89 browser checks on the preview) |
| P2 | "Three ways to play" (three cards from one data source, "Coming" or a real link) | Done (`src/site/content/modes.ts`, rendered into the HTML at build time; destinations validated; unit tests and a browser fixture: link reached by Tab with a visible ring, no empty link; 92/92 browser checks) |
| P3 | "What would you make them play?" (six games from one data source with pixel icons), "Got an idea for one?", metadata and social image (the addition: the cover illustration as the social preview) | Done (`src/site/content/games.ts` and `src/site/game-icons.ts`; "Playable here" back to the cake; invitation as plain copy; new title, description and og tags; cover imported once into `assets/social/`, published as `/social-cover.png`, exempt from the palette check by name and bytes; style guide specimens without the 20-second claim; 98/98 browser checks) |
| P5 | Verify (tests, build, dist check, Docker, browser pass), docs, sensitive-data check, push, check the public site, report | Done (660 unit tests, `check:dist` clean, image healthy, 115/115 browser checks against it (rerun from the start), clean-tree build checked, no sensitive findings; pushed, live after 151 s; headline, one cake by touch and by mouse, the sections and the preview checked on the public site) |

## The moment (sixth brief)

The page pops at one moment: the Host brags, the visitor cuts, the Host is revealed at a worse
split and the cap lands on him. Everything else exists to get the visitor there. Items keep the
brief's numbers (M1 to M9); M8 is built first because the duel draws the cap on the Host, then
the cake, the duel, the board and the tally, the poster, the copy, and the check.

| # | Item | Status |
|---|------|--------|
| M8 | The Host's sprite re-imported (headset in light chalk), the cap as an overlay with a paper-shade edge | Done (33 headset pixels changed, all Chalkboard; `host-cap` with a paper-shade edge on his hair; poses `host-48-finger-down` and `judge-48-sign-up` as patches on the imported grids; tests) |
| M2 | A cake worth cutting (rosettes round the rim, a softer second tone, seeded berries away from the half line, layered cut faces) | Done (6 x 6 rosettes evenly spaced along a traced ring; lit middle in `cream-light`; 3 to 5 berries off the half line, no mirror twins; cut face with two sponge layers, jam and cream; aliases `cream-light` and `cream-shade` replace `piping`; per-column test that decoration changes no score; checked on the page at 360 px) |
| M3 | The duel on the cake (the Host's cut per seed, headline, scoring and dead heats, the sequence, the verdict, the cap, reduced motion, accessibility, the cast at the plate) | Done (`host.ts`, `duel.ts` with tests; cast in the stage, wide 244 x 148 and tall 180 x 208; compare, weigh, verdict, cap with dust; panel at the sign; "One more cake" at once; reduced motion final state; checked by touch at 360 x 800 and by mouse at 1366 x 768 for a win, a loss, a dead heat, identical cuts and an equal-looking split; the browser suite is rewritten in M9) |
| M4 | Fill the empty green (content width, chalk doodles in the margins and gaps, the ledge, the tally, chalk dust) | Done (content at most 1280 px; slot-seeded chalk strokes in the margins at 2x to 4x, marks in the gaps, the ledge at the bottom; the tally in memory, drawn strokes, figures past fifteen, once per cake; tests; checked at 360, 1366 and 1920 px) |
| M1 | The cover as a poster at the top (crops, frame, logo and plate, first screen on a phone, budget, fallback) | Done (`npm run poster:import`: desktop and phone crops, AVIF and JPEG, metadata stripped, manifest with hashes; pixel frame, pins and tape; logo on the board, tagline and status on a plate; phone first screen holds the poster, headline, cake, knife and instruction; 1366 x 768 keeps the result on screen, 1920 x 1080 a 3x stage; `check:dist` exempts only the poster's committed bytes) |
| M5 | The modes ("Somebody has to wear the cap.", one line, no "Coming" tags, new copy) | Done (heading and one line once; no status tags; "Play" link kept for a destination (fixture test); new copy; style guide specimens updated) |
| M6 | The games ("Inside the pack", new order and copy, icons at two body lines, bordered status tags) | Done (new heading, order and copy; icons 3x at every width (phones were 2x; desktop already 3x, not enlarged again); statuses as bordered tags, "Playable here" a tag link to the cake) |
| M7 | The ask ("What's the next cake?", one paragraph) | Done (heading and one paragraph, asked once, no control; page copy test: the brief's headings, no dashes, no match format) |
| M9 | Verify, deploy and report | Done: verified locally (1123 unit tests, `check:dist` clean, image healthy, 112/112 browser checks); pushed with the seventh brief on approval (88aeda7) |

## Second look (seventh brief)

Kept local: no push and no deploy without explicit approval. The captures are shown first.

| # | Item | Status |
|---|------|--------|
| L1 | The poster frame aligned with the mode cards; the first playable view protected | Done (panel margins on the frame; wide: a board-green field with the logo, tagline and status beside a new crop; 1366 x 768: poster 35 %, instruction ends at 715 px; 1920 x 1080: 34 %, 3x stage, instruction ends at 982 px; phone unchanged, instruction ends at 775 px) |
| L2 | The opening duel as one scene (bubble anchored in the stage, the first brag, the tally with the result controls) | Done (wide bubble above the Host inside the stage, clear of cake, line and knife; six-pixel tails in stage pixels; no pointer; "Mine's dead center." first; tally beside "One more cake" from the first win or loss, its place kept from the cut; opening tie leaves it out) |
| L3 | A used board (wiping in the margins, two or three motifs, no gap marks), Party copy, the invitation's room | Done (gap marks and small doodles removed; wiping down both margins, uneven and seeded per slot; two motifs at fixed places on wide screens; quiet area by the invitation, its heading yellow; Party copy shortened; ledge kept) |
| L4 | Verify locally and show the captures | Done (1124 unit tests, `check:dist` clean, local production image healthy, 134/134 browser checks; captures shown). Pushed on approval as 88aeda7; live two minutes later; ten cakes played on the public site, recorded in `docs/verification.md` |

## After the cut (eighth brief)

Pushed 88aeda7 on approval and played ten cakes on the public site first (recorded in
`docs/verification.md`). Everything below is local until the owner approves another push.

| # | Item | Status |
|---|------|--------|
| E1 | After the cut on a phone: the verdict and "One more cake" in view without scrolling by hand | Done (the poster collapses to its plate behind one glide at the verdict; reduced motion jumps; nothing moves before the verdict) |
| E2 | Eraser patches that look wiped, not flat blobs | Done (dust in short runs, dithered edges, bands, a trail in the wipe's direction, at most 55 % cover) |
| E3 | The dashed motif right of the stage replaced by something drawn by hand and partly wiped | Done (a loose spiral in one uneven line, rubbed out by one eraser pass) |
| E4 | The stage's band across the content column | Done (to the rings' outer edges; the stage centred in it from 720 px) |
| E5 | No black strip under the ledge; the board to the bottom edge at every window height | Done (no dark underside; the footer at the window's bottom when the page is short) |
| E6 | Tests, browser pass, captures | Done locally (1135 unit tests, `check:dist` clean, local image healthy, 152/152 browser checks); waiting for the owner's answer, no push |

## Notes

- Commit after each completed numbered item. Never stop inside an item.
- R1 to R5 have no commits of their own: each was built into the original item named above and
  is part of that item's commit. R6 is recorded in `docs/verification.md`.
- Open points for a next session are listed under "Not verified" in `docs/verification.md`.

## Painted landing
- P1 done. 7c65f55, seed 4, DPR 1, Vite preview. Both 360 widths and 1280/1366 show 202 x 160, 1920 shows 303 x 240 CSS px. Cold Resource Timing totals 129579, 128737, 120453, 120453, 120453 bytes at 360x800, 360x640, 1280x720, 1366x768, 1920x1080 respectively. Captures in .verify/painted-landing/.
- P2 done. Painted direction recorded.
- P3 done. Pass the approved PNG directory to python scripts/paint.py.
- P4 done. Studio, registered viewfinder and board, retired poster.
- P5 done. Compare both profiles with node --experimental-strip-types scripts/simulate.mjs.
- P6 done. 10,000 seeds, halfway 61.14% wins vs 59.05%, midpoint 64.83% losses vs 66.27%.
- P7 done. Modes remain unlinked, invitation unchanged.
- P8 done. Checked touch and reduced motion at 360x640.
- P9 done. Link preview, plain board and format fallback.
- P10 done locally. 1118 tests, build, distribution audit, painted browser assertions and 24 profile and route checks passed. Awaiting review.
- P11 done. Scroll depth, solid desk, richer frosting, mode art and closing shot. 1118 tests and browser checks passed.
- P12 done. Scroll opening, direct play link and reduced motion. 1118 tests, build, distribution audit and browser checks passed.
- P13 done locally. Five first-play changes. 1119 unit tests, production build, distribution audit, painted browser checks and 24 route/profile checks passed.
