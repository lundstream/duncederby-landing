import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { COVER, COVER_CHUNKS, pngChunkTypes } from './social.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')
const repo = (rel: string): URL => new URL(`../../${rel}`, import.meta.url)

describe('the social preview cover', () => {
  const derived = readFileSync(repo(COVER.derived))

  it('is a committed, opaque 1200 x 630 PNG', () => {
    const img = PNG.sync.read(derived)
    expect([img.width, img.height]).toEqual([COVER.width, COVER.height])
    for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 255) throw new Error(`pixel ${(i - 3) / 4} is not opaque`)
  })

  it('holds image data only: no text, no embedded manifest', () => {
    expect([...new Set(pngChunkTypes(derived))]).toEqual([...COVER_CHUNKS])
  })

  it('is referenced by index.html with its size and an alt text, and never shown on the page', () => {
    const html = readFileSync(repo('index.html'), 'utf8')
    expect(html).toContain(`<meta property="og:image" content="%SITE_URL%/${COVER.fileName}" />`)
    expect(html).toContain(`<meta property="og:image:width" content="${COVER.width}" />`)
    expect(html).toContain(`<meta property="og:image:height" content="${COVER.height}" />`)
    expect(html).toMatch(/<meta property="og:image:alt" content="[^"]{20,160}" \/>/)
    const body = html.slice(html.indexOf('<body'))
    // The page shows the painting only as the poster's own crops (assets/poster/), never this file.
    expect(body).not.toContain(COVER.fileName)
    expect(body).not.toContain(COVER.derived.split('/').pop() as string)
  })

  // Only where the source is present (it is never committed): the same pixels.
  it.skipIf(!existsSync(repo(COVER.source)))('has exactly the pixels of the source illustration', () => {
    const a = PNG.sync.read(readFileSync(repo(COVER.source)))
    const b = PNG.sync.read(derived)
    expect(Buffer.from(b.data).equals(Buffer.from(a.data))).toBe(true)
  })
})
