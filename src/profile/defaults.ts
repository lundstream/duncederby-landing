/**
 * The one place where the default look is chosen.
 *
 * DEFAULT_PALETTE and DEFAULT_FONT apply when the URL has no ?palette= or ?font= parameter. The
 * favicon and the social preview image are generated in DEFAULT_PALETTE at build time.
 *
 * SOURCE_PALETTE is the palette that hand-made replacement PNGs are drawn in. Each of its colours
 * stands for one role, so a PNG is recoloured into whichever palette is active. It is a separate
 * constant on purpose: once PNGs exist, changing it (or its hex values) breaks them.
 */
import type { FontId } from './fonts.ts'
import type { PaletteId } from './palettes.ts'

export const DEFAULT_PALETTE: PaletteId = 'chalkboard'
export const DEFAULT_FONT: FontId = 'press-start-2p'
export const SOURCE_PALETTE: PaletteId = 'party-paper'
