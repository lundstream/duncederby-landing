/** The brain cell, whole and cracked. */
import { gridFromRows } from '../grid.ts'

export const brainCell = gridFromRows(
  [
    '................',
    '...####..####...',
    '..#ffff##ffff#..',
    '.#f##ff#ff##ff#.',
    '#ff#ff#fff#fff##',
    '#f##ff#ff##ff#f#',
    '#ffffffffffffff#',
    '#ffffffffffffff#',
    '#fff##ffff##fff#',
    '#fff##ffff##fff#',
    '#fffff#ff#fffff#',
    '.#fffff##fffff#.',
    '..##ffffffff##..',
    '...#ff####ff#...',
    '...####..####...',
    '................',
  ],
  {},
  'brain-cell',
)

export const brainCellCracked = gridFromRows(
  [
    '................',
    '...####...###...',
    '..#ffff#.#fff#..',
    '.#f##fff#fffff#.',
    '#ff#fff#fffff###',
    '#f##fff##fff#b##',
    '#ffffffff#ff#b##',
    '#fffffff#ffff#f#',
    '#fff##ffff##fff#',
    '#fff##ffff##fff#',
    '#fffff####fffff#',
    '.#fff#ffff#fff#.',
    '..##ffffffff##..',
    '...#ff####ff#...',
    '...####..####...',
    '................',
  ],
  {},
  'brain-cell-cracked',
)
