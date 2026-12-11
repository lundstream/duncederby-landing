/**
 * Imports the cast (the Host and the Judge) from their Chalkboard source PNGs into a committed
 * sprite module of palette roles.
 *
 *   npm run cast:import
 *
 * The sources live in docs/reference/sprites/, which is never committed or shipped. If a source is
 * missing, the script names it and writes nothing (it never draws a replacement). Every visible
 * pixel must be a Chalkboard color; otherwise the file, the color, its count and its first position
 * are reported and nothing is written. Shapes, colors and transparency are kept exactly.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { PALETTES } from '../src/profile/palettes.ts'
import { CAST_MODULE, CAST_PALETTE, CAST_SOURCES, artModuleSource, gridFromPaletteArt, missingSources } from '../src/profile/sprites/import-art.ts'
import type { PixelGrid } from '../src/profile/sprites/grid.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const root = fileURLToPath(new URL('..', import.meta.url))
const at = (rel: string): string => `${root}${rel}`
const palette = PALETTES[CAST_PALETTE]

const missing = missingSources(CAST_SOURCES, (f) => existsSync(at(f)))
if (missing.length) {
  for (const s of missing) console.error(`Missing source for ${s.id}: ${s.file}`)
  console.error('Nothing was written. Put the missing file in place and run the import again.')
  process.exit(1)
}

const problems: string[] = []
const entries: Array<{ source: (typeof CAST_SOURCES)[number]; grid: PixelGrid }> = []
for (const source of CAST_SOURCES) {
  try {
    const image = PNG.sync.read(readFileSync(at(source.file)))
    entries.push({ source, grid: gridFromPaletteArt(source.file, image, palette) })
  } catch (e) {
    problems.push((e as Error).message)
  }
}
if (problems.length) {
  for (const p of problems) console.error(p)
  console.error(`Nothing was written. Every visible pixel must be one of the 16 ${palette.name} colors.`)
  process.exit(1)
}

writeFileSync(at(CAST_MODULE), artModuleSource(entries, palette, 'scripts/import-cast.ts'))
for (const { source, grid } of entries) console.log(`${source.id}: ${grid.width} x ${grid.height} px from ${source.file}`)
console.log(`wrote ${CAST_MODULE}`)
