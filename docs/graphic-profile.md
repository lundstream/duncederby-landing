# Dunce Derby graphic profile

This document is the single source of truth for how Dunce Derby looks and moves. It is written so
it can be copied unchanged into the game repository. The code that implements it lives in
`src/profile/` (palettes, fonts, pixel stage, sprites, motion) and `src/half-baked/` (the cake,
the scoring and the scale). Where this document and the code disagree, the code's tests decide and
this document gets fixed.

**The match format is not decided yet** (how many rounds, how a match is won). Public copy and
specimens must not promise one: they use neutral labels such as "Host loses" or "Host vs Chat"
instead of a score. The score display stays a UI primitive, shown with sample numbers.

## 1. The principle: what you see is what is scored

Dunce Derby is pixel art because pixel art makes the judging honest. In Half Baked the cake is a
set of virtual pixels and the score is the number of cake pixels on each side of the cut. The scale
judges exactly what the eye sees.

- Never score from hidden sub-pixel geometry, smooth curves or anything the player cannot see.
- The visible cake silhouette and the scored area are the same set of pixels. Decorations may sit
  on top of the cake (they are cake pixels too). Nothing dark lies next to the silhouette: the cake
  has no shadow, because a shadow along the crust reads as part of the cake.
- The displayed numbers, the tilt of the scale and the reaction line all come from the same pixel
  counts, in one function (`judgeCut` in `src/half-baked/scoring.ts`), so they can never disagree.

## 2. Grid and stages

Game scenes are drawn on a canvas at a fixed virtual resolution. One virtual pixel is the smallest
thing that exists.

| Stage | Virtual size | Orientation | Used for |
|-------|--------------|-------------|----------|
| Phone stage | 180 x 320 | Portrait | What a viewer plays on their phone |
| Host stage | 320 x 180 | Landscape, 16:9 | The big screen the streamer captures |
| Duel stage, wide | 244 x 148 | Landscape | The landing page's demo from 1100 px: the Host, the cake and the Judge in one row; the plate and the scale share one space |
| Duel stage, tall | 180 x 208 | Portrait | The same demo on phones: the Host and the Judge over the plate |

- Every position, size and sprite placement is a whole number of virtual pixels.
- The host stage at 4x is exactly 1280 x 720, at 6x exactly 1920 x 1080.

## 3. Scaling

- Scale up by whole numbers only, with nearest-neighbor sampling. No smoothing, no fractional
  scale, no CSS `transform: scale()` on a stage.
- The scale is counted in device pixels, so one virtual pixel is always an exact square of
  physical pixels, also at device pixel ratios such as 1.5 or 2.625.
- A stage is never shown smaller than 1 CSS pixel per virtual pixel. Smaller would be downscaling,
  which is forbidden. When a stage does not fit, the page around it must make room (for example a
  full-bleed figure), never the stage.
- "Fit" stages pick the largest whole-number scale that fits their container and re-fit on
  resize, orientation change and browser zoom.
- "Fixed" stages show an exact CSS size (a 1x thumbnail, the 4x capture view). If the device pixel
  ratio makes that a fractional number of device pixels, the stage says so: colors stay exact,
  but some pixel rows are one device pixel wider. Capture at 100 % zoom on a 1x display for a
  pixel-exact 1280 x 720 picture.

Implementation: `src/profile/pixel-stage.ts` (`chooseScale` is unit tested).

## 4. Color

### Rules

- A palette has exactly 16 colors. Everything that is drawn uses the active palette only: CSS,
  canvas, sprites, generated images. The only other values allowed are `transparent` and
  `currentColor`.
- Code never contains a hex value outside `src/profile/palettes.ts`. It names a **role**
  (`cake`, `outline`) or an **alias** (`on-primary`), and switching the palette is one attribute:
  `<html data-palette="party-paper">`.
- A page can fix its palette: `<html data-palette-fixed="chalkboard">` is always drawn in that
  palette, and `?palette=` is ignored there (the landing page is always Chalkboard).
- Every palette defines the same 16 roles. Aliases map a semantic use to one of the 16 roles per
  palette, so "text on a red stamp" can be light in one palette and dark in another without a 17th
  color.
- Contrast: all text pairings meet WCAG AA (4.5:1), the focus ring and button boundaries 3:1. The
  edge of the scored cake (`cake-shade` on `plate`) is at least 3:1, because that edge is the score.
- Distinctness: every pair of colors in a palette is at least 0.06 apart in OKLab, so neighbors
  survive video compression. At 4x on a stream a virtual pixel is a 4 x 4 block, which also keeps
  color from bleeding under 4:2:0 chroma subsampling.
- These rules are unit tests (`src/profile/palettes.test.ts`); a palette that breaks one does not
  build.

### Roles

| Role | Use |
|------|-----|
| `bg` | Page background |
| `surface` | Panels and the game stage |
| `outline` | Darkest color: sprite outlines, borders, hard shadows |
| `ink` | Main text |
| `muted` | Secondary text, inactive things |
| `primary` | Main action, the host |
| `secondary` | Second action color, the chat |
| `accent` | Highlights and party color |
| `success` | Good results, berry leaves |
| `danger` | Bad results, the ROTTED stamp, berries and jam |
| `cake` | Sponge on a cut face |
| `cake-shade` | Cake crust, the edge of the scored area and of every piece |
| `frosting` | Frosting decorations, the brain cell |
| `plate` | Plate and scale metal |
| `paper` | Dunce cap paper |
| `paper-shade` | Dunce cap shadow side |

### Aliases

| Alias | Use | Chalkboard | Party Paper | Arcade Night |
|-------|-----|------------|-------------|--------------|
| `text` | Body text | `ink` | `ink` | `ink` |
| `text-muted` | Secondary text | `muted` | `muted` | `muted` |
| `border` | Borders of buttons, panels and badges | `outline` | `outline` | `outline` |
| `stage` | Background of the game stage | `surface` | `surface` | `surface` |
| `focus` | Keyboard focus ring | `primary` | `outline` | `accent` |
| `on-primary` | Text on a primary fill | `outline` | `outline` | `outline` |
| `on-secondary` | Text on a secondary fill | `outline` | `outline` | `outline` |
| `on-accent` | Text on an accent fill | `outline` | `outline` | `outline` |
| `on-success` | Text on a success fill | `outline` | `outline` | `outline` |
| `on-danger` | Text on a danger fill (the ROTTED stamp) | `ink` | `surface` | `outline` |
| `icing` | The cake's top: pale buttercream (pink in Party Paper, whose paper is the blue cap) | `paper` | `frosting` | `paper` |
| `cream-light` | The lit side of the cream: rosette highlights and the second tone of the top | `ink` | `surface` | `ink` |
| `cream-shade` | The shaded side of each cream rosette, the fold on a cut face | `paper-shade` | `cake` | `plate` |

### Chalkboard

Dark classroom greens and slate, chalk white, soft chalk colors, cream paper and one strong red.

| Role | Hex | Notes |
|------|-----|-------|
| `bg` | `#1b3227` | Board green |
| `surface` | `#2a4a3a` | Lighter board green |
| `outline` | `#0b1511` | Near-black slate |
| `ink` | `#f3f1e7` | Chalk white |
| `muted` | `#a8c4b3` | Chalk dust |
| `primary` | `#f6d55c` | Yellow chalk |
| `secondary` | `#8ec4ec` | Blue chalk |
| `accent` | `#c9a6f2` | Lilac chalk |
| `success` | `#8edb8c` | Green chalk |
| `danger` | `#cc2a20` | The one strong red |
| `cake` | `#d89a52` | Sponge |
| `cake-shade` | `#7e4625` | Crust |
| `frosting` | `#f8bcd5` | Pink frosting |
| `plate` | `#d0dadb` | Pale slate plate |
| `paper` | `#eedcae` | Cream paper |
| `paper-shade` | `#b39c6a` | Paper in shadow |

### Party Paper

Warm cream background, white cards, saturated party colors and dark ink outlines.

| Role | Hex | Notes |
|------|-----|-------|
| `bg` | `#f9e9c8` | Warm cream |
| `surface` | `#ffffff` | White card |
| `outline` | `#1e1226` | Dark ink |
| `ink` | `#3b2851` | Plum ink for text |
| `muted` | `#6d5a72` | Faded ink |
| `primary` | `#ff6a3d` | Party orange |
| `secondary` | `#4f93f8` | Party blue |
| `accent` | `#ffc928` | Party yellow |
| `success` | `#38b46c` | Party green |
| `danger` | `#d61f48` | Party red |
| `cake` | `#e2a050` | Sponge |
| `cake-shade` | `#8e4b26` | Crust |
| `frosting` | `#ffbcdc` | Pink frosting |
| `plate` | `#d9cdef` | Lilac plate |
| `paper` | `#c4e6f6` | Blue paper (the white is taken by the cards) |
| `paper-shade` | `#7fa9d2` | Blue paper in shadow |

### Arcade Night

Deep navy and purple with a few bright highlights: yellow, violet, cyan, green and a hot red.

| Role | Hex | Notes |
|------|-----|-------|
| `bg` | `#0f0c25` | Deep navy |
| `surface` | `#221a4b` | Night purple |
| `outline` | `#04030d` | Near black |
| `ink` | `#f1eeff` | Cool white |
| `muted` | `#a69ddb` | Lavender gray |
| `primary` | `#ffd23f` | Coin yellow |
| `secondary` | `#b48cff` | Violet |
| `accent` | `#33e1ed` | Cyan |
| `success` | `#6cf08a` | Neon green |
| `danger` | `#ff4d5e` | Hot red |
| `cake` | `#e39352` | Sponge |
| `cake-shade` | `#8a3a29` | Crust |
| `frosting` | `#ffb8e3` | Pink frosting |
| `plate` | `#c4c9ee` | Pale steel plate |
| `paper` | `#fff2d2` | Warm white paper |
| `paper-shade` | `#7f6fb8` | Paper in violet shadow |

Implementation: `src/profile/palettes.ts` (data), `src/profile/tokens.ts` (CSS custom properties
`--c-<role>` and `--c-<alias>`, served as `virtual:profile/tokens.css`).

## 5. Typography

### Rules

- Pixel fonts only, self-hosted, weight 400 only, `font-synthesis: none` (synthetic bold smears
  pixels).
- A font is rendered only at whole multiples of its native size: the size at which one font pixel
  is one CSS pixel. Line heights are whole numbers of font pixels, so baselines land on the grid.
- On a stage, text is drawn at the native size (or a whole multiple), rasterized once and
  thresholded to one palette color. No anti-aliased edges, no colors outside the palette.
- Body text is never below 16 CSS px.

### Candidate fonts

| Font | Native size | Cap height | License | Character |
|------|-------------|------------|---------|-----------|
| Press Start 2P | 8 px | 7 px | OFL-1.1 | Heavy monospaced arcade capitals on an 8x8 grid. Loud and unmistakable, wide on small screens. |
| Silkscreen | 8 px | 5 px | OFL-1.1 | Small, light capitals (lower case is drawn as small capitals). Calm and tidy, smallest on a stage. |
| Jersey 10 | 18.667 px (56/3) | 10 px | OFL-1.1 | Condensed sports-jersey letters with real lower case. Easiest to read in running text. |

Native sizes were measured from the font outlines (units per em divided by the glyph grid).
Licenses were verified in each @fontsource package: the SPDX id in `package.json` and
`metadata.json`, and the full OFL 1.1 text in its `LICENSE` file.

### Type scale

Multiples of the native size, narrow / wide (from 720 CSS px). Sizes in CSS px.

| Step | Press Start 2P | Silkscreen | Jersey 10 |
|------|----------------|------------|-----------|
| small | 2x / 2x (16) | 2x / 2x (16) | 1x / 1x (18.667) |
| body | 2x / 2x (16) | 2x / 2x (16) | 1x / 1x (18.667) |
| lead | 2x / 3x (16, 24) | 2x / 3x (16, 24) | 1x / 2x (18.667, 37.333) |
| h3 | 2x / 3x (16, 24) | 3x / 3x (24) | 1x / 2x (18.667, 37.333) |
| h2 | 3x / 4x (24, 32) | 3x / 4x (24, 32) | 2x / 3x (37.333, 56) |
| h1 | 3x / 5x (24, 40) | 4x / 6x (32, 48) | 2x / 3x (37.333, 56) |
| display | 4x / 6x (32, 48) | 6x / 8x (48, 64) | 3x / 4x (56, 74.667) |

Line heights are set per step in font pixels. Jersey 10's running text gets room between lines:
small 24, body 25 and lead 24 font pixels (2.4 to 2.5 times its 10 px cap height), so at 1x a
body line is 25 CSS px and at 2x a lead line 48 CSS px.

Running text in Jersey 10:

- Paragraphs that are read, not scanned (the landing page's description, the instruction next to
  the cake and the closing invitation), use the lead step: 1x on phones, 2x from 720 px. They stay
  within about 45 characters per line.
- Short headings balance their lines and short paragraphs avoid one-word last lines
  (`text-wrap: balance` and `pretty`).
- A heading that is an instruction breaks where the sense breaks, never inside the task: "Try
  one:" on its own line, then "cut the cake in half." in one piece.

Implementation: `src/profile/fonts.ts` (unit tested), CSS custom properties `--fs-<step>` and
`--lh-<step>`. Switching the font is one attribute: `<html data-font="silkscreen">`.

## 6. UI primitives

- The UI pixel unit `--u` is 2 CSS px. Borders, shadows, padding and gaps are multiples of it.
- Pixel borders have notched corners (four offset box-shadows, corners left empty). Shadows are
  hard, offset by whole units, in `outline`. No rounded corners, no blur, no gradients.
- Primitives: button (default, hover, pressed, focus, disabled), panel, badge, score display
  ("Host 2-1 Chat", sample numbers; the match format is not decided) and the ROTTED stamp.
  Implementation: `src/profile/css/ui.css`; on stages, `drawScore` and `drawLabel` in
  `src/profile/stage-ui.ts`.
- Focus is always visible: a 2-unit ring in the `focus` alias, offset from the element.
- The ROTTED stamp belongs to a lost match only. It is never used as a reaction to a single round.

## 7. Motion

- Positions may tween smoothly, but are rounded to whole virtual pixels when drawn.
- Sprites are never rotated freely and never scaled by a non-integer factor. A tilted thing is a
  separate drawn sprite (the scale beam has one sprite per tilt step).
- The scale tips in fixed steps, one step at a time.
- Scaling effects use whole factors in discrete frames (the HTML stamp lands at 2x, then 1x; the
  stage stamp at 3x, then 2x), never a tween of the scale.
- Nothing fades. Alpha blending would create colors outside the palette, so things appear,
  disappear or move; they never become partly transparent.
- `prefers-reduced-motion: reduce` skips drops, slides and shakes and shows the end state
  directly, after the same short hold.
- There is no sound. Nothing may depend on it.

Implementation: `src/profile/motion.ts` (easing, whole-pixel tweens, shared timings).

## 8. Art

All artwork must be original. Third-party fonts are permitted under their verified open licenses.

No emotes, memes, existing game characters, brand logos or other copyrighted material.

## 9. Sprites

### Format

A sprite is a grid of palette roles, never of hex values, so it recolors with the palette. In code
it is written as rows of characters with a legend (`src/profile/sprites/grid.ts`):

| Char | Role | Char | Role |
|------|------|------|------|
| `.` | transparent | `#` | `outline` |
| `y` | `primary` | `b` | `secondary` |
| `a` | `accent` | `g` | `success` |
| `r` | `danger` | `m` | `muted` |
| `c` | `cake` | `C` | `cake-shade` |
| `f` | `frosting` | `l` | `plate` |
| `p` | `paper` | `P` | `paper-shade` |
| `i` | `ink` | `s` / `k` | `surface` / `bg` |

A sprite may add its own characters for aliases (the stage stamp maps `o` to `on-danger`).

### Conventions

- 1 px `outline` around every shape, flat fills, light from the top left (the shaded side is on the
  right). In the dark palettes the outline melts into the background; the fill carries the shape.
- No isolated single pixels of detail and no 1 px gaps: they do not survive video compression.
- Do not use `ink`, `surface` or `bg` in sprites. `ink` flips from light to dark between palettes,
  and the other two are backgrounds. (The imported cast is the exception, see below: it keeps its
  source colors, and the Judge's white is `ink`.)
- Sizes: icons 16 x 16, characters 32 x 32, full figures of the cast about 32 x 48, viewer avatar
  parts 16 x 16 (layered), scale parts and the wordmark as needed. Sprites may be drawn at a
  whole-number scale (2x on the host stage).
- Anchors are named constants next to the art: `HOST_CAP_ANCHOR` (top of the host's head) and
  `CAP32_BRIM` (center of the cap's brim) place the cap; `KNIFE_SEAM_X` puts the knife's blade
  seam on the cut; `PIVOT_IN_BEAM`, `PAN_ANCHOR` and `BASE_ANCHOR` assemble the scale.
- Every sprite goes through the manifest (`src/profile/sprites/manifest.ts`). The style guide shows
  each one at 1x and enlarged, in the active palette.

### Viewer avatars

A viewer is composed from three 16 x 16 layers: head, face, hat or hair (4 of each), plus a head
color (8) and a hat color (up to 7). The same seed always gives the same viewer. Color contract:
heads are filled with `paper` and hats with `secondary`; the composer swaps those two for the chosen
colors. Faces use `outline`, plus `danger` or `frosting` for mouths and cheeks.

### The cast: imported art

The Host (`host-48`, three-quarter view, pointing to the right) and the Judge (`judge-48`, facing
front, holding a blank card) are finished art drawn in **Chalkboard**, not code. They are imported
once and committed as ordinary role grids (`src/profile/sprites/art/cast.ts`), so a build never
needs the source files:

1. The source PNGs are `docs/reference/sprites/host_48_chalkboard.png` and
   `judge_48_chalkboard.png`. They are not in Git, the build or the Docker image.
2. `npm run cast:import` checks every visible pixel against Chalkboard's 16 colors and stops with
   the file, the color, its count and its first position if one is off; a partly transparent pixel
   stops it too. If a source is missing it names it and writes nothing (it never draws a
   replacement).
3. It writes `cast.ts` with each pixel as the role of its color, at the source size, transparency
   kept. A unit test compares the committed grids with the sources pixel for pixel whenever the
   sources are present.

In Chalkboard the cast is exactly the source art. The other palettes recolor it by role like any
sprite, but it was not drawn for them (the skin is `paper`, the Judge's white is `ink`, the Host's
headset is light chalk, `muted` with a `plate` highlight); use the cast where Chalkboard is the
palette. The style guide marks these sprites "imported".

### Poses and the cap

- A pose is a patch on an imported grid (`src/profile/sprites/art/cast-poses.ts`): rows of legend
  characters where `.` keeps the imported pixel and `-` clears it. A re-import therefore carries
  through to every pose. The style guide marks them "derived from imported art".
- `host-48-finger-down`: the Host's pointing finger one pixel lower, the moment his own cut is
  revealed. Nothing else moves.
- `judge-48-sign-up`: the Judge lifts his blank sign beside his face for the verdict. The pose is
  37 px wide because the sign is held out. The sign stays blank; the result is shown next to it,
  never written on the sprite.
- `host-cap`: the cap as the Host wears it, the logo's paper cone with its red band in the cast's
  style. It is drawn over `host-48` at `HOST_CAP_AT` (14 rows above his head), and its bottom
  edge is `paper-shade` where it sits in his dark hair, because an outline there would melt into
  the hair. The Host wears it only after he has lost; nobody else ever does.

### The sprites

The table lists every manifest id and its size. A replacement PNG must have exactly this size.

<!-- sprite-table:start -->
| Sprite id | Size (px) | Use |
|-----------|-----------|-----|
| `logo-wordmark` | 41 x 39 | The DUNCE DERBY wordmark with the cap |
| `dunce-cap-16` | 16 x 16 | Dunce cap, small: favicon, loser icon |
| `dunce-cap-32` | 32 x 32 | Dunce cap, large: lands on the host |
| `host-avatar` | 32 x 32 | The host |
| `host-avatar-lose` | 32 x 32 | The host in the losing pose (same silhouette) |
| `host-48` | 33 x 48 | The Host, full figure, pointing (imported Chalkboard art) |
| `judge-48` | 31 x 47 | The Judge, full figure (imported Chalkboard art) |
| `host-48-finger-down` | 33 x 48 | The Host with his pointing finger one pixel lower: his own cut is revealed |
| `judge-48-sign-up` | 37 x 47 | The Judge lifting his blank sign beside his face: the verdict |
| `host-cap` | 17 x 17 | The cap as the Host wears it, drawn over host-48 at HOST_CAP_AT (only after he loses) |
| `brain-cell` | 16 x 16 | Brain cell, whole |
| `brain-cell-cracked` | 16 x 16 | Brain cell, cracked |
| `viewer-head-1` | 16 x 16 | Viewer head shape 1 (fill p = head color) |
| `viewer-head-2` | 16 x 16 | Viewer head shape 2 (fill p = head color) |
| `viewer-head-3` | 16 x 16 | Viewer head shape 3 (fill p = head color) |
| `viewer-head-4` | 16 x 16 | Viewer head shape 4 (fill p = head color) |
| `viewer-face-1` | 16 x 16 | Viewer face 1 |
| `viewer-face-2` | 16 x 16 | Viewer face 2 |
| `viewer-face-3` | 16 x 16 | Viewer face 3 |
| `viewer-face-4` | 16 x 16 | Viewer face 4 |
| `viewer-hat-1` | 16 x 16 | Viewer hat or hair 1 (fill b = hat color) |
| `viewer-hat-2` | 16 x 16 | Viewer hat or hair 2 (fill b = hat color) |
| `viewer-hat-3` | 16 x 16 | Viewer hat or hair 3 (fill b = hat color) |
| `viewer-hat-4` | 16 x 16 | Viewer hat or hair 4 (fill b = hat color) |
| `stamp-rotted` | 56 x 20 | ROTTED stamp for stages |
| `knife` | 6 x 19 | Cut marker; blade seam on the cut |
| `scale-base` | 39 x 30 | Scale post and foot |
| `scale-beam-l3` | 123 x 28 | Scale beam, tilt step -3 |
| `scale-beam-l2` | 123 x 28 | Scale beam, tilt step -2 |
| `scale-beam-l1` | 123 x 28 | Scale beam, tilt step -1 |
| `scale-beam-0` | 123 x 28 | Scale beam, tilt step 0 |
| `scale-beam-r1` | 123 x 28 | Scale beam, tilt step 1 |
| `scale-beam-r2` | 123 x 28 | Scale beam, tilt step 2 |
| `scale-beam-r3` | 123 x 28 | Scale beam, tilt step 3 |
| `scale-pan` | 54 x 10 | Scale pan on its stem |
<!-- sprite-table:end -->

## 10. Replacing a placeholder with a hand-made PNG

1. **Palette.** Draw with the 16 colors of the **source palette, Party Paper** (section 4), and
   nothing else. Ready-made palette files are in `assets/palettes/party-paper.hex` (Aseprite,
   Lospec) and `assets/palettes/party-paper.gpl` (GIMP, Aseprite, Krita). Each color stands for its
   role, so the finished sprite is drawn in whichever palette is active, exactly like a code-drawn
   placeholder: a pixel painted in Party Paper's `cake` color becomes Chalkboard's `cake` color.
2. **Transparency.** Pixels are either fully opaque or fully transparent (alpha 0). No soft edges,
   no anti-aliasing, no partly transparent pixels.
3. **Size.** Exactly the size in the table above, at 1x: one image pixel is one virtual pixel. Do
   not upscale; the game scales.
4. **Name.** `assets/sprites/<sprite id>.png`, for example `assets/sprites/dunce-cap-16.png`.
5. **Color contracts.** Viewer heads use `paper` (`#c4e6f6`) for the part that takes the head
   color; hats use `secondary` (`#4f93f8`) for the part that takes the hat color.
6. **Aliases.** A PNG can only name roles. Where a code-drawn sprite uses an alias (the stage
   stamp's letters use `on-danger`), the PNG pixel names the role that the alias means in Party
   Paper (`surface`), and that role is used in every palette. Check such sprites in all three
   palettes in the style guide.
7. **Export.** PNG, 8-bit RGBA or indexed. Color profiles and gamma chunks are ignored: the raw
   values are read.
8. **Build.** Run `npm run dev` or `npm run build`. The build validates every file in
   `assets/sprites/` and stops with an error that names the file, the color and where it was found,
   for example:
   `assets/sprites/dunce-cap-16.png: colors outside the source palette (Party Paper): #ff00ff (1 px, first at 3,5)`.
   A wrong size, a partly transparent pixel or a file name that is not a manifest id also stop it.
9. **Check.** The style guide's Sprites section marks the sprite "from PNG". The favicon and the
   social preview image are regenerated from it.

The source palette is a separate constant (`SOURCE_PALETTE` in `src/profile/defaults.ts`). Once
PNGs exist, do not change it or Party Paper's hex values: the PNGs would stop matching.

## 11. Half Baked: the cake, the cut and the scale

### The cake

- Seen from the top, with even thickness: area is weight.
- Generated from a seed with integer-only arithmetic, so every device gets the same cake from the
  same seed (`src/half-baked/cake.ts`).
- Every cake is one 4-connected blob without holes, between 72 and 112 pixels wide and at most 88
  tall, clearly irregular (at most 90 % of it overlaps its own mirror image, and cutting through the
  middle of its bounding box is at least 4 points off), and it has at least one cut in the great
  band. Candidates that fail are re-rolled deterministically. Some cakes have no exactly equal cut on
  a column boundary; that is fine as long as a great cut exists.

### Drawing the cake

One look for every cake: a cream cake seen straight from above. The cake colors are `cake-shade`,
`icing`, `cream-light`, `cream-shade`, `cake`, `danger`, `success` and `frosting`; the plate uses
none of them.

- **Before the cut only the top shows.** No front edge, no thickness: height, sponge and jam are
  saved for the reveal. Every cake pixel is drawn in a cake color and no other pixel is.
- **Crust.** Every pixel of the set with a neighbor outside it (left, right, up or down) is
  `cake-shade`. It is the edge of the scored area, at least 3:1 against the plate, and nothing is
  ever drawn over it: the pixel inside the crust is always plain `icing`.
- **Rosettes all the way round.** 6 x 6 cream rosettes are piped round the whole rim, one pixel of
  icing inside the crust. The ring their centers follow is traced pixel by pixel (so concave sides
  are walked in order), measured, and divided into equal stretches of about 7 pixels from a seeded
  starting point: they are evenly spaced, with a pixel of icing between neighbors. Each rosette is
  `icing` with a `cream-light` highlight on its top left, a `cream-shade` shaded side on its bottom
  right and a shaded swirl in its middle.
- **A second, softer tone.** Inside the rosettes the top is `icing`, and its middle is lit in
  `cream-light`: the middle shrunk and moved three pixels towards the top left, so a crescent of
  plain cream stays along its lower right and the cream reads as a thick layer. The tone follows
  the outline, never the half line.
- **Berries.** Three to five berries (`danger` with a `frosting` highlight, shaded with
  `cake-shade`, two `success` leaves each), placed from the seed on the middle of the top, a pixel
  clear of the rosettes and of each other. **No decoration shows where the middle is:** every berry
  pixel stays at least 8 columns from the true half line (the best cut), no berry has a mirror twin
  on the other side of that line (distance to the line and height both within 4 pixels), and the
  gap the berries leave around the line is off-center by at least 4 pixels. No other berry red is
  on the top.
- **The cut face.** After a cut each piece is a copy of its part of the whole cake, so the
  decorations stay where they were. Its own outline, the cut included, is crust, so a piece's
  outline is its scored boundary. Inside it, in every row the cut went through, the face is drawn
  from the cut inwards: the crust of the cut, a sponge layer, a band of jam and cream, the second
  sponge layer, the cream on top and the fold where the face meets the top (`cake-shade`, `cake`,
  `cake`, `danger`, `icing`, `cake`, `cake`, `icing`, `icing`, `cream-shade`). This is cosmetic
  only: it changes colors inside the piece, never its pixels.
- **Decoration never changes a score.** Scores come from the cake's mask, never from a drawing.
  The drawing, every decoration and cut face included, has exactly the mask's pixels in every
  column, so counting what is drawn on either side of any cut gives the same counts (tested for 200
  cakes at every cut).
- The plate is an oval in `plate` with an `outline` rim and a `muted` ring.
- **No shadow.** The crust on the plain plate is the silhouette. A dithered shadow was tried and
  removed: even with a pixel of plate between them it hugged the crust and read as a dark edge of
  the cake. Within 3 px outside the cake the plate is only `plate` or its `muted` ring.
- Every placement uses integer arithmetic and the seeded RNG, so the same seed gives the same
  decorations on every device.
- Implementation: `src/half-baked/render.ts`, tested in `render.test.ts` (drawn silhouette = scored
  set for the cake and for both pieces at every cut, the same counts with and without decoration,
  crust edge kept clear, rosettes all round and evenly spaced, berries away from and not mirrored
  about the half line, the second tone, cut-face layers, plain plate around the cake).


### The cut

- One vertical cut on a column boundary. A boundary has no width in virtual pixels, so the cut
  line is drawn at device resolution, centered on it, across the plate. The knife sits above the
  plate with its blade seam on the boundary and never covers a cake pixel.
- Touch: the line follows the finger and can be adjusted until release, which cuts. Just above the
  fingertip the line is drawn wider with light edges, so the finger does not hide it. A vertical
  swipe scrolls the page and cancels the aim. Mouse: move, click. Keyboard: the stage is a slider;
  arrows move one column (Shift: five), Home and End jump to the edges, Enter or Space cuts.
- Exactly one instruction, right under the stage, for the input in use (`INSTRUCTIONS` in
  `src/half-baked/demo.ts`): "Drag to aim. Release to cut." for touch, "Move to aim. Click to
  cut." for a mouse, and "Arrow keys to aim. Enter to cut." only while the stage has keyboard focus.
  Before any input a coarse pointer means touch; after that the last pointer used decides. The
  instruction is the stage's accessible description, and the result takes its place after a cut.

### Judging the cut

`judgeCut(left, right)` in `src/half-baked/scoring.ts` is the only place a cut is judged. The
numbers, the tilt and the reaction line all come from it, and so do the texts below
(`splitParts`, `splitLabel`, `scoringDetail`, `resultSentence`).

| Pixel counts | The split formatter shows | Scale | Band |
|--------------|---------------------------|-------|------|
| Exactly equal | "Perfect 50/50" | Level | great (perfect lines) |
| Unequal, rounds to 50/50 | "Almost 50/50" (and "right heavier" where there is room) | 1 step toward the heavier half | great |
| 49/51 to 48/52 | "49 / 51" | 1 step | great (49/51) or average (48/52) |
| 47/53 to 40/60 | the numbers, "47 / 53" | 2 steps | average |
| Beyond 40/60 | the numbers, "33 / 67" | 3 steps | terrible |

- Percentages are whole numbers that always sum to 100 (left share rounded half to even, which is
  symmetric).
- The scale always tips toward the side with more pixels, one fixed step at a time.
- Reaction lines live in `src/half-baked/lines.ts`: calm and impressed for great cuts, a short dry
  roast otherwise. The "perfect" lines are used only for exactly equal counts.
- A cut never earns the ROTTED stamp. The stamp belongs to a lost match.

### The duel (the landing page's demo)

The visitor cuts against the Host, a fictional opponent, on the same cake
(`src/half-baked/host.ts`, `src/half-baked/duel.ts`).

- **The Host's cut is chosen once per cake, from its seed alone** (`hostCut`): not from the
  pointer, the input method, earlier results or the visit's score, and it never changes. It is
  scored from the pixels of the cake that is shown, exactly like the visitor's. About 70 % of his
  cuts are plausible near-middle cuts (48/52 to 44/56), 15 % excellent (49/51 or better; half of
  those are the best cut on the cake, so he can be exactly right) and 15 % embarrassing misses
  (35/65 to 15/85).
- **Scoring.** Each cut's score is its imbalance, the absolute difference between its left and
  right pixel counts. Lower wins. Equal imbalances are a dead heat, mirrored cuts at different
  columns included. On one cake two imbalances always differ by an even number of pixels.
- **The splits use the formatter's words**: "Perfect 50/50" only for exactly equal halves, "Almost
  50/50" for a near miss. When both splits look equally good on screen (the same distance from
  50/50, both exact or neither) but the imbalances differ, a short explanation gives the real
  difference: "Your cut was closer by 52 pixels of imbalance."
- **The verdict line**: "The Host wears the cap." when the visitor wins, "The cap is yours." when
  the Host wins, "Dead heat." when nobody does.
- **The cap.** If the visitor wins, the cap drops onto the Host's head (with a little chalk dust)
  and he wears it until the next cake: the only time a figure on the landing page wears the cap,
  and only because he lost. If the Host wins or it is a dead heat, nobody wears it.
- **The Judge's reaction follows the quality of the visitor's cut, not who won**: a great cut gets
  a calm acknowledgement even when the Host was a pixel better, a bad one gets the roast.
- **"How it's scored"** holds a small static picture of the cake with both cuts (solid and dashed)
  and both cuts' counts and imbalances.
- **Screen readers** get the whole outcome in one live update when the cut is made: both cuts,
  the Host's split included, who was closer, the explanation if any, and the reaction.

### The reveal

1. **Before the cut** the Host stands still and sure with one brag in a bubble, and only the
   visitor's aiming line is drawn. The first cake of a visit always opens with "Mine's dead
   center."; later cakes take "Perfect. Obviously." or "Watch and learn." (or the first again)
   from the seed. The bubble stands inside the stage, beside the Host (tall) or above him (wide),
   with a six-pixel tail in the stage's grid, never over the cake, the aiming line or the knife,
   and it never takes a pointer.
2. **Compare (1100 ms).** Both cuts on the intact cake: the visitor's solid in `outline`, the
   Host's dashed in `danger`, labelled YOU and HOST beside their lines (one line labelled
   "YOU + HOST" when they are the same cut). The Host lowers his pointing finger by one pixel.
3. **Weigh.** Knife (240 ms), the visitor's halves separate (260 ms) and travel to the pans
   (560 ms), the scale tips one step per 150 ms, then a beat (500 ms) with the tipped scale alone.
4. **Verdict.** The Judge lifts his sign and the result panel beside it shows both splits and the
   verdict line, and stays. The reaction, the explanation and "How it's scored" appear under the
   stage, where their room was already kept, so nothing moves.
5. **The cap** (only if the visitor won): 160 ms later it falls onto the Host (520 ms,
   accelerating, a 3 px bounce) and a few specks of chalk dust fall from the brim.

"One more cake" is there from the moment of the cut and starts the next cake at once, whatever
is still moving. With reduced motion the complete final state is shown at once: the pieces on the
tipped scale, the sign up, the panel, the cap on the Host if he lost. That state carries the whole
joke on its own.

- The scale tells the joke first: the heavier piece sinks and the lighter one rises before any
  number appears.
- Each piece is trimmed to its own rows, so its lowest row rests on its pan; nothing floats.
- On the duel stages the plate and the scale share one space, and the cast stands where no piece
  can reach: beside the pans (wide) or above the highest piece (tall). Pieces on the pans stay
  between the cast (`piecesBetween`).
- The result panel belongs to the Judge's sign: the same white card with a `paper-shade` edge,
  with a pixel tail towards the sign. The sign itself stays blank.
- The page around a stage never scrolls by itself during or after a reveal.


## 12. Host loses

The identity moment, on the host stage (`src/profile/scenes/host-loses.ts`): the scene freezes on
the host's losing pose, the dunce cap drops onto the head (520 ms, accelerating, with a 3 px
bounce), then the ROTTED stamp lands on the host's body: one frame at 3x, then 2x, with a one-pixel
jolt. A neutral "Host loses" label stays readable throughout (no score: the match format is not
decided). With reduced motion the end state is shown at once. ROTTED appears only here, at the end
of a lost match.

## 13. Stream readability

- The host stage is judged at exactly 4x (1280 x 720): the style guide's capture view renders the
  scene at that size in the top-left corner of its own page.
- Thumbnails are judged at 1x (320 x 180), the size of a typical stream thumbnail.
- Stage text is drawn with a one-pixel halo in the stage color so it stays readable over art.
- The text that matters on stream (who cut what) is drawn at 2x where it fits.

## 14. Accessibility

- WCAG AA contrast for every text pairing in every palette (tested), 3:1 for focus rings and
  button boundaries.
- Everything works with a keyboard; focus is always visible. The Half Baked stage is a slider with
  a label, a value and instructions, and the result is announced in a polite live region.
- Canvas art has a text alternative or is marked decorative.
- `prefers-reduced-motion` is respected everywhere. There is no sound.

## 15. Verifying the palette rule

All three palettes exist in a build on purpose, and replacement PNGs keep their own pixels until
they are loaded, so "no color outside the active palette" is checked in three ways:

1. **Build time.** Replacement PNGs are rejected unless every pixel is a source-palette color
   (section 10). `npm run check:dist` fails if any CSS color literal is not a palette token with
   its palette's exact value, if any JavaScript color is not a palette color, if an inline style
   exists, or if a generated image has a pixel outside the default palette.
2. **Unit tests.** Every sprite, placeholder or PNG, is rendered in every palette and must use only
   that palette's colors.
3. **In a browser.** `npm run verify:browser` opens the pages in each palette and checks every
   canvas pixel, then screenshots the pages with all text made transparent (browser text
   anti-aliasing is not a palette color and is excluded) and checks every remaining pixel. A page
   with a fixed palette (the landing page, Chalkboard) is checked against that palette whatever
   `?palette=` says.

**The exceptions: painted art.** A site may publish finished, painted cover art as its link
preview (the Vite plugin's `socialImage` option replaces the generated `social-preview.png`); it is
never drawn on a page, only named in the preview metadata. A page may also show painted art as an
ordinary image, such as the landing page's poster: cropped and scaled like a photo, inside a frame
that is pixel art in the palette. Neither is held to a palette. `check:dist` exempts exactly those
files, by their committed bytes (the cover by name, the poster by the hashes in its manifest), and
the browser check leaves the painting's own box out of its screenshot test; everything else keeps
the check, the poster's frame, logo, pins and plate included.

## Painted show
The landing is a painted studio with a code-drawn task. Painted layers including the cake,
brand images and studio are exempt from the 16-color limit. Keep Jersey 10 for headings and
numerals. Presenter in code is HOST here because he competes. Props belong to their game.
Only the loser wears the cap. The D in the logo is the brand exception.
