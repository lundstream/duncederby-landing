/**
 * Half Baked scene layout and drawing for both stages. Browser only (draws on a canvas).
 *
 * Phone stage (180 x 320): plate and cake in the upper half, the scale at the bottom.
 * Host stage (320 x 180): the scale fills the stage under a text area.
 */
import type { Palette } from '../profile/palettes.ts'
import { resolveColor } from '../profile/palettes.ts'
import { drawGrid, drawSprite } from '../profile/sprites/bank.ts'
import { KNIFE_SEAM_X, KNIFE_TIP_Y } from '../profile/sprites/art/knife.ts'
import { BASE_ANCHOR, BEAM_HALF_LENGTH, PAN_ANCHOR, PIVOT_IN_BEAM, beamOffset, beamSpriteId } from '../profile/sprites/art/scale.ts'
import type { PixelGrid } from '../profile/sprites/grid.ts'
import { splitAt, type Cake } from './cake.ts'
import { cakeGrid, pieceMasks, plateGrid, shadowGrid, wholeMask } from './render.ts'
import { judgeCut, type CutResult } from './scoring.ts'

export interface Point {
  x: number
  y: number
}

export interface StageLayout {
  width: number
  height: number
  /** Center of the cake's bounding box. */
  cakeCenter: Point
  /** The scale's pivot. */
  pivot: Point
}

export const PHONE_LAYOUT: StageLayout = { width: 180, height: 320, cakeCenter: { x: 90, y: 110 }, pivot: { x: 90, y: 288 } }
export const HOST_LAYOUT: StageLayout = { width: 320, height: 180, cakeCenter: { x: 160, y: 90 }, pivot: { x: 160, y: 150 } }

export interface PreparedCake {
  cake: Cake
  seed: number
  cakeGrid: PixelGrid
  plate: PixelGrid
  shadow: PixelGrid
  /** Top-left of the cake's bounding box on the stage. */
  origin: Point
  /** Top-left of the plate on the stage. */
  plateAt: Point
}

export function prepareCake(cake: Cake, layout: StageLayout): PreparedCake {
  const origin = { x: layout.cakeCenter.x - Math.floor(cake.width / 2), y: layout.cakeCenter.y - Math.floor(cake.height / 2) }
  const plate = plateGrid(cake)
  return {
    cake,
    seed: cake.seed,
    cakeGrid: cakeGrid(wholeMask(cake), cake.seed),
    plate: plate.grid,
    shadow: shadowGrid(cake, plate),
    origin,
    plateAt: { x: origin.x + plate.offsetX, y: origin.y + plate.offsetY },
  }
}

export interface PreparedCut {
  cut: number
  result: CutResult
  left: PixelGrid
  right: PixelGrid
  leftWidth: number
  rightWidth: number
}

/** Everything about one cut: the counts, the verdict (from judgeCut) and the two piece grids. */
export function prepareCut(p: PreparedCake, cut: number): PreparedCut {
  const { left, right } = pieceMasks(p.cake, cut)
  const counts = splitAt(p.cake, cut)
  return {
    cut,
    result: judgeCut(counts.left, counts.right),
    left: cakeGrid(left, p.seed),
    right: cakeGrid(right, p.seed),
    leftWidth: left.width,
    rightWidth: right.width,
  }
}

export interface PanPlacement {
  /** Top-left of the pan sprite. */
  at: Point
  /** Center column of the pan. */
  centerX: number
  /** Row just above the pan's rim, where a piece's bottom row goes. */
  restY: number
}

export function pans(layout: StageLayout, tilt: number): { left: PanPlacement; right: PanPlacement } {
  const place = (dx: number): PanPlacement => {
    const coreTop = layout.pivot.y + beamOffset(dx, tilt)
    const centerX = layout.pivot.x + dx
    const top = coreTop - 1 - PAN_ANCHOR.y
    return { at: { x: centerX - PAN_ANCHOR.x, y: top }, centerX, restY: top - 1 }
  }
  return { left: place(-BEAM_HALF_LENGTH), right: place(BEAM_HALF_LENGTH) }
}

/** Where each piece rests on its pan: centered on the pan, kept inside the stage. */
export function piecesOnPans(layout: StageLayout, tilt: number, c: PreparedCut): { left: Point; right: Point } {
  const p = pans(layout, tilt)
  const put = (pan: PanPlacement, w: number, h: number): Point => {
    const x = Math.max(2, Math.min(layout.width - 2 - w, pan.centerX - Math.floor(w / 2)))
    return { x, y: pan.restY - h + 1 }
  }
  return { left: put(p.left, c.leftWidth, c.left.height), right: put(p.right, c.rightWidth, c.right.height) }
}

export function fillStage(ctx: CanvasRenderingContext2D, layout: StageLayout, palette: Palette): void {
  ctx.fillStyle = resolveColor(palette, 'stage')
  ctx.fillRect(0, 0, layout.width, layout.height)
}

export function drawPlate(ctx: CanvasRenderingContext2D, p: PreparedCake, palette: Palette, shadow: boolean): void {
  drawGrid(ctx, p.plate, p.plateAt.x, p.plateAt.y, palette)
  if (shadow) drawGrid(ctx, p.shadow, p.plateAt.x, p.plateAt.y, palette)
}

export function drawScale(ctx: CanvasRenderingContext2D, layout: StageLayout, tilt: number, palette: Palette): void {
  drawSprite(ctx, 'scale-base', layout.pivot.x - BASE_ANCHOR.x, layout.pivot.y - BASE_ANCHOR.y, palette)
  drawSprite(ctx, beamSpriteId(tilt), layout.pivot.x - PIVOT_IN_BEAM.x, layout.pivot.y - PIVOT_IN_BEAM.y, palette)
  const p = pans(layout, tilt)
  drawSprite(ctx, 'scale-pan', p.left.at.x, p.left.at.y, palette)
  drawSprite(ctx, 'scale-pan', p.right.at.x, p.right.at.y, palette)
}

/** The knife with its blade seam on the cut boundary and its tip at `tipY`. */
export function drawKnife(ctx: CanvasRenderingContext2D, boundaryX: number, tipY: number, palette: Palette): void {
  drawSprite(ctx, 'knife', boundaryX - KNIFE_SEAM_X, tipY - KNIFE_TIP_Y, palette)
}

/** A settled reveal: the scale at the cut's tilt with both pieces resting on the pans. */
export function drawSettledReveal(ctx: CanvasRenderingContext2D, layout: StageLayout, c: PreparedCut, palette: Palette): void {
  drawScale(ctx, layout, c.result.tilt, palette)
  const at = piecesOnPans(layout, c.result.tilt, c)
  if (c.leftWidth > 0) drawGrid(ctx, c.left, at.left.x, at.left.y, palette)
  if (c.rightWidth > 0) drawGrid(ctx, c.right, at.right.x, at.right.y, palette)
}

/** The first column boundary whose displayed split is exactly `leftPct`/`100 - leftPct`, or null. */
export function findCutWithLeftPercent(p: PreparedCake, leftPct: number): number | null {
  for (let c = 0; c <= p.cake.width; c++) {
    const { left, right } = splitAt(p.cake, c)
    if (judgeCut(left, right).leftPct === leftPct) return c
  }
  return null
}

/** The row where the knife tip rests while aiming: just above the plate. */
export function knifeRestY(p: PreparedCake): number {
  return p.plateAt.y - 1
}

/**
 * The cut line, drawn at device resolution exactly on the column boundary (a boundary has no width
 * in virtual pixels). Two device pixels or more, centered on the boundary, across the plate.
 */
export function drawCutLine(ctx: CanvasRenderingContext2D, p: PreparedCake, cut: number, deviceScale: number, palette: Palette): void {
  const x = (p.origin.x + cut) * deviceScale
  const half = Math.max(1, Math.floor(deviceScale / 3))
  const top = (p.plateAt.y + 1) * deviceScale
  const bottom = (p.plateAt.y + p.plate.height - 1) * deviceScale
  ctx.fillStyle = resolveColor(palette, 'outline')
  ctx.fillRect(Math.round(x - half), top, half * 2, bottom - top)
}

/** How far above the fingertip the touch marker sits, and how long it is, in virtual pixels. */
export const TOUCH_MARKER = { gap: 8, length: 26 } as const

/**
 * While a finger aims, the cut line just above the fingertip is drawn wider with light edges, so
 * the player sees exactly where the cut is although the finger covers the touch point. Device
 * resolution, centered on the boundary; it never hides more than the boundary itself.
 */
export function drawTouchMarker(ctx: CanvasRenderingContext2D, p: PreparedCake, cut: number, touchY: number, deviceScale: number, palette: Palette): void {
  const x = (p.origin.x + cut) * deviceScale
  const core = Math.max(1, Math.floor(deviceScale / 3)) + 1
  const edge = Math.max(1, Math.floor(deviceScale / 2))
  const bottomV = Math.max(p.plateAt.y + TOUCH_MARKER.length, Math.round(touchY) - TOUCH_MARKER.gap)
  const top = (bottomV - TOUCH_MARKER.length) * deviceScale
  const height = TOUCH_MARKER.length * deviceScale
  ctx.fillStyle = resolveColor(palette, 'paper')
  ctx.fillRect(Math.round(x - core - edge), top, (core + edge) * 2, height)
  ctx.fillStyle = resolveColor(palette, 'outline')
  ctx.fillRect(Math.round(x - core), top, core * 2, height)
}
