/**
 * Imports the cover illustration used as the social preview image.
 *
 *   npm run cover:import
 *
 * Reads COVER.source in src/site/social.ts (under docs/reference/, never committed), checks that it is a
 * 1200 x 630 PNG, and writes assets/social/cover-1200x630.png: the same pixels, re-encoded as plain
 * RGB without any other chunk (no text, no embedded manifest). If the source is missing it is named
 * and nothing is written. The cover is painted art and is not held to the palette.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COVER, pngChunkTypes } from '../src/site/social.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const root = fileURLToPath(new URL('..', import.meta.url))
const source = `${root}${COVER.source}`
const target = `${root}${COVER.derived}`

if (!existsSync(source)) {
  console.error(`Missing source for the social preview: ${COVER.source}`)
  console.error('Nothing was written. Put the file in place and run the import again.')
  process.exit(1)
}

const bytes = readFileSync(source)
const image = PNG.sync.read(bytes)
if (image.width !== COVER.width || image.height !== COVER.height) {
  console.error(`${COVER.source} is ${image.width} x ${image.height} px; the social preview must be exactly ${COVER.width} x ${COVER.height}. Nothing was written.`)
  process.exit(1)
}
let translucent = 0
for (let i = 3; i < image.data.length; i += 4) if (image.data[i] !== 255) translucent++
if (translucent) {
  console.error(`${COVER.source} has ${translucent} pixels that are not fully opaque; link previews would show them on an unknown background. Nothing was written.`)
  process.exit(1)
}

const out = new PNG({ width: image.width, height: image.height, colorType: 2, inputHasAlpha: true })
out.data = image.data
const encoded = PNG.sync.write(out, { colorType: 2, inputHasAlpha: true })
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, encoded)

const dropped = pngChunkTypes(bytes).filter((t) => !['IHDR', 'IDAT', 'IEND'].includes(t))
console.log(`${COVER.derived}: ${image.width} x ${image.height}, ${encoded.length} bytes (source ${bytes.length} bytes)`)
console.log(`chunks kept: ${[...new Set(pngChunkTypes(encoded))].join(', ')}; dropped from the source: ${dropped.length ? [...new Set(dropped)].join(', ') : 'none'}`)
