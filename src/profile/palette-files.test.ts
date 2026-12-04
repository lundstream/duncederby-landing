import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PALETTE_IDS, PALETTES } from './palettes.ts'
import { paletteGplFile, paletteHexFile } from './palette-files.ts'

const file = (name: string): string => readFileSync(new URL(`../../assets/palettes/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

describe('assets/palettes', () => {
  it.each(PALETTE_IDS)('has up-to-date .hex and .gpl files for %s', (id) => {
    // Regenerate with: node --experimental-strip-types scripts/write-palette-files.ts
    expect(file(`${id}.hex`)).toBe(paletteHexFile(PALETTES[id]))
    expect(file(`${id}.gpl`)).toBe(paletteGplFile(PALETTES[id]))
  })
})
