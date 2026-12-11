/**
 * Build-time images made from the sprites, always in DEFAULT_PALETTE: the favicon, the Apple
 * touch icon and the 1200 x 630 social preview. Everything is composed on a virtual grid and
 * scaled up by whole numbers with nearest-neighbor sampling. Node only.
 */
import { createRequire } from 'node:module'
import { DEFAULT_PALETTE } from '../defaults.ts'
import { PALETTES, type ColorName, type Palette } from '../palettes.ts'
import { blit, emptyGrid, fillRect, renderRgba, scaled, type PixelGrid } from '../sprites/grid.ts'
import { resolveSprite, type SpriteOverrides } from '../sprites/manifest.ts'
import { CAP32_BRIM } from '../sprites/art/dunce-cap.ts'
import { HOST_CAP_ANCHOR } from '../sprites/art/host.ts'
import { avatarParts, composeAvatar } from '../sprites/viewer-avatar.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

export function encodePng(grid: PixelGrid, palette: Palette, factor = 1, background?: ColorName): Buffer {
  let g = grid
  if (background) {
    g = emptyGrid(grid.width, grid.height)
    fillRect(g, 0, 0, g.width, g.height, background)
    blit(g, grid, 0, 0)
  }
  const big = scaled(g, factor)
  const png = new PNG({ width: big.width, height: big.height })
  png.data = Buffer.from(renderRgba(big, palette))
  return PNG.sync.write(png, { colorType: 6 })
}

/** A .ico file holding PNG images (supported by every current browser). */
export function encodeIco(pngs: Array<{ size: number; data: Buffer }>): Buffer {
  const header = Buffer.alloc(6 + 16 * pngs.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = header.length
  pngs.forEach((p, i) => {
    const e = 6 + i * 16
    header.writeUInt8(p.size >= 256 ? 0 : p.size, e)
    header.writeUInt8(p.size >= 256 ? 0 : p.size, e + 1)
    header.writeUInt8(0, e + 2)
    header.writeUInt8(0, e + 3)
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(p.data.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += p.data.length
  })
  return Buffer.concat([header, ...pngs.map((p) => p.data)])
}

/** Centers `src` inside a new grid of the given size. */
function centered(src: PixelGrid, width: number, height: number): PixelGrid {
  const out = emptyGrid(width, height)
  blit(out, src, Math.floor((width - src.width) / 2), Math.floor((height - src.height) / 2))
  return out
}

export interface BrandImage {
  fileName: string
  contentType: string
  data: Buffer
}

/**
 * The favicon, the touch icon and, unless `social` is false (a site that publishes its own cover,
 * see the plugin's `socialImage` option), the generated social preview.
 */
export function buildBrandImages(overrides: SpriteOverrides = {}, { social = true }: { social?: boolean } = {}): BrandImage[] {
  const palette = PALETTES[DEFAULT_PALETTE]
  const sprite = (id: string): PixelGrid => resolveSprite(id, overrides)
  const cap16 = sprite('dunce-cap-16')
  const cap32 = sprite('dunce-cap-32')

  const ico = encodeIco([
    { size: 16, data: encodePng(centered(cap16, 16, 16), palette, 1) },
    { size: 32, data: encodePng(centered(cap16, 16, 16), palette, 2) },
  ])

  // 180 x 180, opaque (iOS fills transparency with black): the 32 px cap at 5x on the page color.
  const touch = encodePng(centered(cap32, 36, 36), palette, 5, 'bg')

  return [
    { fileName: 'favicon.ico', contentType: 'image/x-icon', data: ico },
    { fileName: 'apple-touch-icon.png', contentType: 'image/png', data: touch },
    ...(social ? [{ fileName: 'social-preview.png', contentType: 'image/png', data: encodePng(socialScene(sprite), palette, 6) }] : []),
  ]
}

/** First row with an opaque pixel. */
function topRow(g: PixelGrid): number {
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.data[y * g.width + x] !== 255) return y
  return 0
}

/**
 * The social preview: 200 x 105 virtual pixels, 6x = 1200 x 630. The wordmark at 2x on the left
 * above a row of viewers, and on the right the host at 2x wearing the dunce cap, cropped at the
 * shoulders like a portrait.
 */
export function socialScene(sprite: (id: string) => PixelGrid): PixelGrid {
  const W = 200
  const H = 105
  const scene = emptyGrid(W, H)
  fillRect(scene, 0, 0, W, H, 'bg')
  fillRect(scene, 0, H - 12, W, 12, 'surface')
  fillRect(scene, 0, H - 13, W, 1, 'outline')

  // Host and cap on the right; the cap's tip sits 3 px below the top edge.
  const host = scaled(sprite('host-avatar-lose'), 2)
  const cap = scaled(sprite('dunce-cap-32'), 2)
  const capDy = (HOST_CAP_ANCHOR.y - CAP32_BRIM.y) * 2
  const hostX = W - host.width - 8
  const hostY = 3 - capDy - topRow(cap)
  blit(scene, host, hostX, hostY)
  blit(scene, cap, hostX + (HOST_CAP_ANCHOR.x - CAP32_BRIM.x) * 2, hostY + capDy)

  // Wordmark on the left, as large as a whole factor allows above the viewers.
  const left = hostX - 6
  const mark = sprite('logo-wordmark')
  const viewersTop = H - 12 - 16 + 3 // viewers stand on the floor, feet slightly in front of its edge
  const markScale = Math.max(1, Math.min(Math.floor((left - 8) / mark.width), Math.floor((viewersTop - 1) / mark.height)))
  const big = scaled(mark, markScale)
  blit(scene, big, Math.floor((left - big.width) / 2), Math.max(1, Math.floor((viewersTop - big.height) / 2)))

  // A row of viewers standing on the floor under the wordmark.
  const count = Math.floor((left - 6) / 18)
  const rowX = Math.floor((left - (count * 18 - 2)) / 2)
  for (let i = 0; i < count; i++) blit(scene, composeAvatar(avatarParts(`social-${i}`), sprite), rowX + i * 18, viewersTop)
  return scene
}
