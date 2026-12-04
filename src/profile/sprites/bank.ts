/**
 * Browser-side sprite access: the manifest plus the validated replacement PNGs (baked in at
 * build time), and canvas drawing in the active palette. Rendered sprites are cached per palette.
 */
import overrides from 'virtual:profile/sprite-overrides'
import type { Palette } from '../palettes.ts'
import { renderRgba, type PixelGrid } from './grid.ts'
import { resolveSprite, type SpriteOverrides } from './manifest.ts'

const OVERRIDES: SpriteOverrides = overrides

/** The grid for a sprite id (replacement PNG if there is one, otherwise the placeholder). */
export function sprite(id: string): PixelGrid {
  return resolveSprite(id, OVERRIDES)
}

/** Whether a sprite comes from a hand-made PNG. */
export function spriteSource(id: string): 'png' | 'placeholder' {
  return id in OVERRIDES ? 'png' : 'placeholder'
}

const cache = new WeakMap<PixelGrid, Map<string, HTMLCanvasElement>>()

/** A 1x canvas of a grid in a palette. Cached, so drawing every frame is cheap. */
export function gridCanvas(grid: PixelGrid, palette: Palette): HTMLCanvasElement {
  let perPalette = cache.get(grid)
  if (!perPalette) {
    perPalette = new Map()
    cache.set(grid, perPalette)
  }
  let canvas = perPalette.get(palette.id)
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = grid.width
    canvas.height = grid.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D is not available')
    const img = ctx.createImageData(grid.width, grid.height)
    img.data.set(renderRgba(grid, palette))
    ctx.putImageData(img, 0, 0)
    perPalette.set(palette.id, canvas)
  }
  return canvas
}

/** Draws a grid at a whole-number position and an optional whole-number scale. */
export function drawGrid(ctx: CanvasRenderingContext2D, grid: PixelGrid, x: number, y: number, palette: Palette, factor = 1): void {
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(gridCanvas(grid, palette), Math.round(x), Math.round(y), grid.width * factor, grid.height * factor)
}

export function drawSprite(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, palette: Palette, factor = 1): void {
  drawGrid(ctx, sprite(id), x, y, palette, factor)
}
