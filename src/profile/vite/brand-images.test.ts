import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { rgbToHex } from '../color.ts'
import { DEFAULT_PALETTE } from '../defaults.ts'
import { PALETTES } from '../palettes.ts'
import { buildBrandImages } from './brand-images.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

const allowed = new Set(Object.values(PALETTES[DEFAULT_PALETTE].colors))

function decode(data: Buffer): { width: number; height: number; data: Uint8Array } {
  return PNG.sync.read(data)
}

function offPalette(img: { data: Uint8Array }): string[] {
  const bad = new Set<string>()
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] as number
    if (a === 0) continue
    const hex = rgbToHex([img.data[i] as number, img.data[i + 1] as number, img.data[i + 2] as number])
    if (a !== 255 || !allowed.has(hex)) bad.add(`${hex}/${a}`)
  }
  return [...bad]
}

describe('brand images', () => {
  const images = buildBrandImages()
  const get = (name: string): Buffer => {
    const img = images.find((i) => i.fileName === name)
    if (!img) throw new Error(`missing ${name}`)
    return img.data
  }

  it('makes a 1200 x 630 social preview in the default palette only', () => {
    const img = decode(get('social-preview.png'))
    expect([img.width, img.height]).toEqual([1200, 630])
    expect(offPalette(img)).toEqual([])
  })

  it('makes an opaque 180 x 180 touch icon in the default palette only', () => {
    const img = decode(get('apple-touch-icon.png'))
    expect([img.width, img.height]).toEqual([180, 180])
    for (let i = 3; i < img.data.length; i += 4) expect(img.data[i]).toBe(255)
    expect(offPalette(img)).toEqual([])
  })

  it('makes a favicon.ico with 16 and 32 px PNG images in the default palette only', () => {
    const ico = get('favicon.ico')
    expect(ico.readUInt16LE(2)).toBe(1)
    const count = ico.readUInt16LE(4)
    expect(count).toBe(2)
    const sizes: number[] = []
    for (let i = 0; i < count; i++) {
      const e = 6 + i * 16
      const len = ico.readUInt32LE(e + 8)
      const off = ico.readUInt32LE(e + 12)
      const png = decode(ico.subarray(off, off + len))
      sizes.push(png.width)
      expect(offPalette(png)).toEqual([])
    }
    expect(sizes).toEqual([16, 32])
  })

  it('scales by whole numbers only: the social image is made of 6 x 6 blocks', () => {
    const img = decode(get('social-preview.png'))
    for (let y = 0; y < img.height; y += 6) {
      for (let x = 0; x < img.width; x += 6) {
        const o = (y * img.width + x) * 4
        for (let dy = 0; dy < 6; dy++) {
          for (let dx = 0; dx < 6; dx++) {
            const p = ((y + dy) * img.width + x + dx) * 4
            if (img.data[p] !== img.data[o] || img.data[p + 1] !== img.data[o + 1] || img.data[p + 2] !== img.data[o + 2]) {
              throw new Error(`block at ${x},${y} is not uniform`)
            }
          }
        }
      }
    }
  })
})
