/**
 * What holds the poster on the chalkboard (landing page only, not the game's profile): two
 * pushpins at its top corners and a strip of tape across a bottom corner. Pixel art in the cast's
 * style: a 1 px outline, flat fills, the light from the top left. The tape's slant is drawn, never
 * rotated.
 */
import { gridFromRows } from '../profile/sprites/grid.ts'

/** A red pushpin seen from the front: the head with a highlight, and its needle into the board. */
export const PIN = gridFromRows(
  [
    '..####..',
    '.#pprr#.',
    '#pprrrr#',
    '#prrrrr#',
    '#rrrrrC#',
    '.#rrCC#.',
    '..####..',
    '...##...',
    '...##...',
  ],
  {},
  'poster-pin',
)

/** A strip of pale tape across a corner, torn at both ends (`l` plate, `m` its shaded edge). */
export const TAPE = gridFromRows(
  [
    '..........##..',
    '........##ll#.',
    '......##lllll#',
    '....##lllllllm',
    '..##llllllllm.',
    '##lllllllllm..',
    'mllllllllmm...',
    '.mlllllmm.....',
    '..mllmm.......',
    '...mm.........',
  ],
  {},
  'poster-tape',
)
