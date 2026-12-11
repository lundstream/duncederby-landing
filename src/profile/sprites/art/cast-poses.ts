/**
 * Poses derived from the imported cast (cast.ts), and the cap the Host wears when he loses.
 *
 * The imported grids stay exactly as supplied; every pose here is a patch applied to them, so a
 * re-import (npm run cast:import) carries through to the poses. A patch is rows of legend
 * characters at an offset: '.' keeps the pixel underneath, '-' clears it, anything else paints
 * that role. Everything is drawn in the cast's own style: 1 px outline, flat fills, the light from
 * the top left.
 */
import { BASE_LEGEND, TRANSPARENT, colorIndex, emptyGrid, gridFromRows, type Legend, type PixelGrid } from '../grid.ts'
import { host48, judge48 } from './cast.ts'

/** Patch legend: the shared legend without '.', plus '-' for "clear this pixel". */
const PATCH_LEGEND: Legend = Object.fromEntries(Object.entries(BASE_LEGEND).filter(([c]) => c !== '.'))

/**
 * A copy of `base` on a canvas of `width` x `height` (the base at `baseAt`), with patches applied
 * in order. Each patch is drawn with its top-left at `at` in the new canvas.
 */
export function patchGrid(
  base: PixelGrid,
  patches: ReadonlyArray<{ at: { x: number; y: number }; rows: readonly string[] }>,
  size: { width: number; height: number; baseAt?: { x: number; y: number } } = { width: base.width, height: base.height },
): PixelGrid {
  const out = emptyGrid(size.width, size.height)
  const bx = size.baseAt?.x ?? 0
  const by = size.baseAt?.y ?? 0
  for (let y = 0; y < base.height; y++) {
    for (let x = 0; x < base.width; x++) {
      const v = base.data[y * base.width + x] as number
      const tx = x + bx
      const ty = y + by
      if (v === TRANSPARENT || tx < 0 || ty < 0 || tx >= out.width || ty >= out.height) continue
      out.data[ty * out.width + tx] = v
    }
  }
  for (const patch of patches) {
    patch.rows.forEach((row, py) => {
      ;[...row].forEach((ch, px) => {
        if (ch === '.') return
        const tx = patch.at.x + px
        const ty = patch.at.y + py
        if (tx < 0 || ty < 0 || tx >= out.width || ty >= out.height) throw new RangeError(`Patch pixel ${tx},${ty} is outside the ${out.width} x ${out.height} pose`)
        if (ch === '-') {
          out.data[ty * out.width + tx] = TRANSPARENT
          return
        }
        const role = PATCH_LEGEND[ch]
        if (!role) throw new Error(`Unknown patch character "${ch}"`)
        out.data[ty * out.width + tx] = colorIndex(role)
      })
    })
  }
  return out
}

/* ---------- The Host ---------- */

/**
 * The cap, as the Host wears it: the paper cone of the logo's cap with its red band, drawn in the
 * cast's style, and a paper-shade edge along the bottom where it sits in his hair (an outline
 * there would melt into the dark hair). Drawn over host-48 at HOST_CAP_AT.
 */
export const hostCap = gridFromRows(
  [
    '.........##......',
    '........#pP#.....',
    '........#pP#.....',
    '.......#ppP#.....',
    '.......#ppPP#....',
    '......#pppPP#....',
    '......#pppPP#....',
    '.....#ppppPP#....',
    '.....#ppppPPP#...',
    '....#pppppPPP#...',
    '....#pppppPPP#...',
    '...#ppppppPPPP#..',
    '...#ppppppPPPP#..',
    '..#rrrrrrrrrrrr#.',
    '.#rrrrrrrrrrrrrr#',
    '.#rrrrrrrrrrrrrr#',
    '..PPPPPPPPPPPPPP.',
  ],
  {},
  'host-cap',
)

/** Top-left of hostCap on host-48: the band sits on the crown, the shaded edge in the hair. */
export const HOST_CAP_AT = { x: 5, y: -14 } as const

/**
 * The Host with his pointing finger one pixel lower: the moment his own cut is revealed. Only the
 * finger moves; the rest of the hand and the arm stay as imported.
 */
export const hostFingerDown: PixelGrid = patchGrid(host48, [
  {
    at: { x: 29, y: 22 },
    rows: ['----', '####', 'ppp#', '####'],
  },
])

/* ---------- The Judge ---------- */

/** Width of the Judge's raised-sign pose: the sign is held out beside him, so the pose is wider. */
const SIGN_POSE_WIDTH = 37

/**
 * The Judge lifting his small sign: the lowered arm and the sign at his hip are cleared, and the
 * arm is drawn bent, the fist at his shoulder holding the sign up beside his face. The sign stays
 * blank: the result is shown next to it on the page, never written on the sprite.
 */
export const judgeSignUp: PixelGrid = patchGrid(
  judge48,
  [
    // Everything right of the vest, from the shoulder down, is redrawn: the arm bends out at the
    // waist and comes back up to a fist at the shoulder, the stick rises from the fist and the
    // sign stands beside his face. The hip and the leg are closed where the lowered arm and the
    // sign used to be. Columns 23 to 36, rows 8 to 44; '.' keeps the imported pixel.
    {
      at: { x: 23, y: 8 },
      rows: [
        '..---#########',
        '..---#iiiiiiP#',
        '..---#iiiiiiP#',
        '..---#iiiiiiP#',
        '..---#iiiiiiP#',
        '..---#iiiiiiP#',
        '..---#PPPPPPP#',
        '..---#########',
        '--------#P#---',
        '--------#P#---',
        '-------#####--',
        '.#----#ppppp#-',
        '..#---#ppppP#-',
        '...#-#ppppPP#-',
        '...#-#pppPP#--',
        '...i#pppPP#---',
        '..ii#ppPP#----',
        '..iii#ppP#----',
        '.iiiii#pP#----',
        '#ciiiii##-----',
        '#ccciii#------',
        '#C#####-------',
        '##------------',
        '#-------------',
        '#-------------',
        '#-------------',
        '#-------------',
        '#-------------',
        '#-------------',
        '--------------',
        '--------------',
        '--------------',
        '--------------',
        '--------------',
        '--------------',
        '--------------',
        '--------------',
      ],
    },
  ],
  { width: SIGN_POSE_WIDTH, height: judge48.height },
)
