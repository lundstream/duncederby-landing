import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { POSTER, type PosterManifest } from './poster.ts'

const repo = (rel: string): URL => new URL(`../../${rel}`, import.meta.url)
const manifest = JSON.parse(readFileSync(repo(POSTER.manifest), 'utf8')) as PosterManifest
const html = readFileSync(repo('index.html'), 'utf8')

/** The JPEG marker segments before the image data (APP1 is EXIF or XMP, APP2 an ICC profile). */
function jpegMarkers(data: Buffer): number[] {
  const markers: number[] = []
  for (let o = 2; o + 4 <= data.length && data[o] === 0xff; ) {
    const m = data[o + 1] as number
    markers.push(m)
    if (m === 0xda) break
    o += 2 + data.readUInt16BE(o + 2)
  }
  return markers
}

describe('the poster files', () => {
  it('are a desktop and a phone crop, each as AVIF with a JPEG fallback', () => {
    const kinds = manifest.files.map((f) => `${f.crop} ${f.type}`)
    for (const k of ['wide image/avif', 'wide image/jpeg', 'phone image/avif', 'phone image/jpeg']) expect(kinds).toContain(k)
    // One phone file per format: a phone fetches exactly one file.
    expect(manifest.files.filter((f) => f.crop === 'phone' && f.type === 'image/avif')).toHaveLength(1)
  })

  it('are committed exactly as the manifest says, within their budgets', () => {
    for (const f of manifest.files) {
      const data = readFileSync(repo(f.file))
      expect(createHash('sha256').update(data).digest('hex'), f.file).toBe(f.sha256)
      expect(data.length).toBe(f.bytes)
      expect(data.length, f.file).toBeLessThanOrEqual(POSTER.budget[f.crop])
      // The crop's shape is kept: no stretching.
      const [x0, y0, x1, y1] = f.box
      expect(Math.abs(f.width / f.height - (x1 - x0) / (y1 - y0))).toBeLessThan(0.01)
    }
  })

  it('carry the pixels only: no EXIF, no color profile, no other metadata', () => {
    for (const f of manifest.files) {
      const data = readFileSync(repo(f.file))
      if (f.type === 'image/jpeg') {
        const markers = jpegMarkers(data)
        expect(markers).not.toContain(0xe1) // APP1: EXIF or XMP
        expect(markers).not.toContain(0xe2) // APP2: ICC profile
        expect(markers.filter((m) => m >= 0xe3 && m <= 0xef)).toEqual([])
      } else {
        expect(data.includes(Buffer.from('Exif'))).toBe(false)
        expect(data.includes(Buffer.from('prof'))).toBe(false)
      }
    }
  })
})

describe('the poster on the page', () => {
  const picture = /<picture>([\s\S]*?)<\/picture>/.exec(html)?.[1] ?? ''
  const sources = [...picture.matchAll(/<source\b([^>]*)\/?>/g)].map((m) => m[1] as string)
  const attr = (tag: string, name: string): string | null => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? null

  it('offers the desktop crop only from 720 px, so a phone fetches only the phone file', () => {
    const wide = sources.filter((s) => /poster-wide/.test(s))
    const phone = sources.filter((s) => /poster-phone/.test(s))
    expect(wide.length).toBe(2)
    for (const s of wide) expect(attr(s, 'media')).toBe('(min-width: 720px)')
    expect(phone).toHaveLength(1)
    expect(attr(phone[0] as string, 'media')).toBeNull()
    expect(attr(phone[0] as string, 'type')).toBe('image/avif')
    // The fallback image is the phone JPEG.
    expect(/<img[^>]*src="\/assets\/poster\/poster-phone-\d+\.jpg"/.test(picture)).toBe(true)
    // The AVIF comes first for each crop, the JPEG after it.
    expect(attr(wide[0] as string, 'type')).toBe('image/avif')
    expect(attr(wide[1] as string, 'type')).toBe('image/jpeg')
  })

  it('names every file of the manifest, with its real size, and nothing else', () => {
    const named = [...picture.matchAll(/\/assets\/poster\/[a-z0-9-]+\.(?:avif|jpg)/g)].map((m) => m[0].slice(1))
    expect(new Set(named)).toEqual(new Set(manifest.files.map((f) => f.file)))
    for (const tag of [...sources, /<img\b([^>]*)>/.exec(picture)?.[1] ?? '']) {
      const file = manifest.files.find((f) => tag.includes(f.file))
      expect(file).toBeDefined()
      const largest = manifest.files.filter((f) => f.crop === file!.crop).sort((a, b) => b.width - a.width)[0]!
      expect([attr(tag, 'width'), attr(tag, 'height')]).toEqual([String(largest.width), String(largest.height)])
    }
  })

  it('has a short text alternative', () => {
    const alt = /<img[^>]*alt="([^"]*)"/.exec(picture)?.[1] ?? ''
    expect(alt.length).toBeGreaterThan(20)
    expect(alt.length).toBeLessThan(140)
    expect(alt).not.toMatch(/–|—/)
  })

  it('comes after the skip link, which leads to the playable demo', () => {
    const skip = html.indexOf('class="skip-link" href="#demo"')
    expect(skip).toBeGreaterThan(0)
    expect(skip).toBeLessThan(html.indexOf('<picture>'))
    expect(html).toMatch(/<section class="duel page" id="demo"/)
  })
})
