/**
 * Writes assets/palettes/<id>.hex and .gpl for every palette (for Aseprite, GIMP, Krita).
 *   node --experimental-strip-types scripts/write-palette-files.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { PALETTE_IDS, PALETTES } from '../src/profile/palettes.ts'
import { paletteGplFile, paletteHexFile } from '../src/profile/palette-files.ts'

const dir = new URL('../assets/palettes/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const id of PALETTE_IDS) {
  writeFileSync(new URL(`${id}.hex`, dir), paletteHexFile(PALETTES[id]))
  writeFileSync(new URL(`${id}.gpl`, dir), paletteGplFile(PALETTES[id]))
  console.log(`wrote assets/palettes/${id}.hex and .gpl`)
}
