# Dunce Derby graphic profile

This document is the single source of truth for how Dunce Derby looks and moves. It is written so
it can be copied unchanged into the game repository. The code that implements it lives in
`src/profile/` (palettes, fonts, pixel stage, sprites, motion) and `src/half-baked/` (the cake,
the scoring and the scale). Where this document and the code disagree, the code's tests decide and
this document gets fixed.

## 1. The principle: what you see is what is scored

Dunce Derby is pixel art because pixel art makes the judging honest. In Half Baked the cake is a
set of virtual pixels and the score is the number of cake pixels on each side of the cut. The scale
judges exactly what the eye sees.

- Never score from hidden sub-pixel geometry, smooth curves or anything the player cannot see.
- The visible cake silhouette and the scored area are the same set of pixels. Decorations may sit
  on top of the cake (they are cake pixels too). A shadow may sit outside the cake, but it must
  read clearly as a shadow (dithered, never a cake colour) and it is never counted.
- The displayed numbers, the tilt of the scale and the reaction line all come from the same pixel
  counts, in one function (`judgeCut` in `src/half-baked/scoring.ts`), so they can never disagree.

## 2. Grid and stages

Game scenes are drawn on a canvas at a fixed virtual resolution. One virtual pixel is the smallest
thing that exists.

| Stage | Virtual size | Orientation | Used for |
|-------|--------------|-------------|----------|
| Phone stage | 180 x 320 | Portrait | What a viewer plays on their phone |
| Host stage | 320 x 180 | Landscape, 16:9 | The big screen the streamer captures |

- Every position, size and sprite placement is a whole number of virtual pixels.
- The host stage at 4x is exactly 1280 x 720, at 6x exactly 1920 x 1080.

## 3. Scaling

- Scale up by whole numbers only, with nearest-neighbour sampling. No smoothing, no fractional
  scale, no CSS `transform: scale()` on a stage.
- The scale is counted in device pixels, so one virtual pixel is always an exact square of
  physical pixels, also at device pixel ratios such as 1.5 or 2.625.
- A stage is never shown smaller than 1 CSS pixel per virtual pixel. Smaller would be downscaling,
  which is forbidden. When a stage does not fit, the page around it must make room (for example a
  full-bleed figure), never the stage.
- "Fit" stages pick the largest whole-number scale that fits their container and re-fit on
  resize, orientation change and browser zoom.
- "Fixed" stages show an exact CSS size (a 1x thumbnail, the 4x capture view). If the device pixel
  ratio makes that a fractional number of device pixels, the stage says so: colours stay exact,
  but some pixel rows are one device pixel wider. Capture at 100 % zoom on a 1x display for a
  pixel-exact 1280 x 720 picture.

Implementation: `src/profile/pixel-stage.ts` (`chooseScale` is unit tested).

## 4. Colour

### Rules

- A palette has exactly 16 colours. Everything that is drawn uses the active palette only: CSS,
  canvas, sprites, generated images. The only other values allowed are `transparent` and
  `currentColor`.
- Code never contains a hex value outside `src/profile/palettes.ts`. It names a **role**
  (`cake`, `outline`) or an **alias** (`on-primary`), and switching the palette is one attribute:
  `<html data-palette="party-paper">`.
- Every palette defines the same 16 roles. Aliases map a semantic use to one of the 16 roles per
  palette, so "text on a red stamp" can be light in one palette and dark in another without a 17th
  colour.
- Contrast: all text pairings meet WCAG AA (4.5:1), the focus ring and button boundaries 3:1. The
  edge of the scored cake (`cake-shade` on `plate`) is at least 3:1, because that edge is the score.
- Distinctness: every pair of colours in a palette is at least 0.06 apart in OKLab, so neighbours
  survive video compression. At 4x on a stream a virtual pixel is a 4 x 4 block, which also keeps
  colour from bleeding under 4:2:0 chroma subsampling.
- These rules are unit tests (`src/profile/palettes.test.ts`); a palette that breaks one does not
  build.

### Roles

| Role | Use |
|------|-----|
| `bg` | Page background |
| `surface` | Panels and the game stage |
| `outline` | Darkest colour: sprite outlines, borders, hard shadows |
| `ink` | Main text |
| `muted` | Secondary text, inactive things |
| `primary` | Main action, the host |
| `secondary` | Second action colour, the chat |
| `accent` | Highlights and party colour |
| `success` | Good results |
| `danger` | Bad results, the ROTTED stamp |
| `cake` | Cake top |
| `cake-shade` | Cake crust, the edge of the scored area |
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

### Chalkboard

Dark classroom greens and slate, chalk white, soft chalk colours, cream paper and one strong red.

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

Warm cream background, white cards, saturated party colours and dark ink outlines.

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
| `muted` | `#a69ddb` | Lavender grey |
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
- On a stage, text is drawn at the native size (or a whole multiple), rasterised once and
  thresholded to one palette colour. No anti-aliased edges, no colours outside the palette.
- Body text is never below 16 CSS px.

### Candidate fonts

| Font | Native size | Cap height | Licence | Character |
|------|-------------|------------|---------|-----------|
| Press Start 2P | 8 px | 7 px | OFL-1.1 | Heavy monospaced arcade capitals on an 8x8 grid. Loud and unmistakable, wide on small screens. |
| Silkscreen | 8 px | 5 px | OFL-1.1 | Small, light capitals (lower case is drawn as small capitals). Calm and tidy, smallest on a stage. |
| Jersey 10 | 18.667 px (56/3) | 10 px | OFL-1.1 | Condensed sports-jersey letters with real lower case. Easiest to read in running text. |

Native sizes were measured from the font outlines (units per em divided by the glyph grid).
Licences were verified in each @fontsource package: the SPDX id in `package.json` and
`metadata.json`, and the full OFL 1.1 text in its `LICENSE` file.

### Type scale

Multiples of the native size, narrow / wide (from 720 CSS px). Sizes in CSS px.

| Step | Press Start 2P | Silkscreen | Jersey 10 |
|------|----------------|------------|-----------|
| small | 2x / 2x (16) | 2x / 2x (16) | 1x / 1x (18.667) |
| body | 2x / 2x (16) | 2x / 2x (16) | 1x / 1x (18.667) |
| lead | 2x / 3x (16, 24) | 2x / 3x (16, 24) | 1x / 1x (18.667) |
| h3 | 2x / 3x (16, 24) | 3x / 3x (24) | 1x / 2x (18.667, 37.333) |
| h2 | 3x / 4x (24, 32) | 3x / 4x (24, 32) | 2x / 2x (37.333) |
| h1 | 3x / 5x (24, 40) | 4x / 6x (32, 48) | 2x / 3x (37.333, 56) |
| display | 4x / 6x (32, 48) | 6x / 8x (48, 64) | 3x / 4x (56, 74.667) |

Implementation: `src/profile/fonts.ts` (unit tested), CSS custom properties `--fs-<step>` and
`--lh-<step>`. Switching the font is one attribute: `<html data-font="silkscreen">`.

## 6. UI primitives

- The UI pixel unit `--u` is 2 CSS px. Borders, shadows, padding and gaps are multiples of it.
- Pixel borders have notched corners (four offset box-shadows, corners left empty). Shadows are
  hard, offset by whole units, in `outline`. No rounded corners, no blur, no gradients.
- Primitives: button (default, hover, pressed, focus, disabled), panel, badge, score display
  ("Host 2-1 Chat") and the ROTTED stamp. Implementation: `src/profile/css/ui.css`.
- Focus is always visible: a 2-unit ring in the `focus` alias, offset from the element.
- The ROTTED stamp belongs to a lost match only. It is never used as a reaction to a single round.

## 7. Motion

- Positions may tween smoothly, but are rounded to whole virtual pixels when drawn.
- Sprites are never rotated freely and never scaled by a non-integer factor. A tilted thing is a
  separate drawn sprite (the scale beam has one sprite per tilt step).
- The scale tips in fixed steps, one step at a time.
- Scaling effects use whole factors in discrete frames (the stamp lands at 2x, then 1x), never a
  tween of the scale.
- `prefers-reduced-motion: reduce` skips drops, slides and shakes and shows the end state
  directly, after the same short hold.
- There is no sound. Nothing may depend on it.

## 8. Art

All artwork must be original. Third-party fonts are permitted under their verified open licenses.

No emotes, memes, existing game characters, brand logos or other copyrighted material.
