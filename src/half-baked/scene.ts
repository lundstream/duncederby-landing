/**
 * Half Baked scene layout and drawing for every stage. Browser only (draws on a canvas).
 *
 * Phone stage (180 x 320): plate and cake in the upper half, the scale at the bottom.
 * Host stage (320 x 180): the scale fills the stage under a text area.
 * Duel stages (the landing page's demo): the Host and the Judge stand in the stage. Wide (244 x
 * 148): the Host's finger, the cake and the Judge's sign on one line. Tall (180 x 208, phones):
 * both over the plate. In both the plate and the scale share one space; the scale takes the
 * plate's place once the pieces leave it, so the result appears where the player is looking.
 */
import type { FontDef } from '../profile/fonts.ts'
import { easing, progress, TIMING, tweenPx } from '../profile/motion.ts'
import type { Palette } from '../profile/palettes.ts'
import { resolveColor } from '../profile/palettes.ts'
import { drawGrid, drawSprite, sprite } from '../profile/sprites/bank.ts'
import { HOST_CAP_AT } from '../profile/sprites/art/cast-poses.ts'
import { KNIFE_SEAM_X, KNIFE_TIP_Y } from '../profile/sprites/art/knife.ts'
import { BASE_ANCHOR, BEAM_HALF_LENGTH, PAN_ANCHOR, PIVOT_IN_BEAM, beamOffset, beamSpriteId } from '../profile/sprites/art/scale.ts'
import type { PixelGrid } from '../profile/sprites/grid.ts'
import { drawLabel } from '../profile/stage-ui.ts'
import { splitAt, type Cake } from './cake.ts'
import { cakeGrid, cutPieces, plateGrid, type Piece } from './render.ts'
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
  /**
   * The plate and the scale share one space: the plate is shown while aiming and cutting, the
   * scale from the moment the pieces leave the plate. Otherwise both are always shown.
   */
  shared?: boolean
  /** Pieces on the pans stay between these columns ([from, to)); the whole stage by default. */
  piecesBetween?: readonly [number, number]
}

/** An HTML overlay of the duel (the Host's bubble, the result panel), placed from the layout. */
export interface OverlaySpot {
  /** The point the overlay's tail points at, in virtual pixels (may lie beside the stage). */
  anchor: Point
  /** Which side of the anchor the overlay sits on. */
  side: 'left' | 'right' | 'above'
  /** The area it must fit in, in virtual pixels; without one it sits beside the stage. */
  box?: { x: number; y: number; width: number; height: number }
}

/**
 * The demo stage with the Host and the Judge in it: the Host's finger, the cake and the Judge's
 * sign on one line of sight (wide), or the two of them over the plate on a phone (tall).
 */
export interface DuelLayout extends StageLayout {
  name: 'wide' | 'tall'
  /** Top-left of the Host (host-48 and its poses). */
  host: Point
  /** Top-left of the Judge (judge-48; the raised-sign pose shares it and is wider to the right). */
  judge: Point
  bubble: OverlaySpot
  panel: OverlaySpot
}

/** Points on the cast sprites, in sprite pixels. */
export const CAST_POINTS = {
  /** The Host's pointing fingertip (row 23 of host-48). */
  finger: { x: 32, y: 23 },
  /** The front of the Host's face, by his mouth. */
  mouth: { x: 22, y: 15 },
  /** The top of the Host's hair, where a bubble above him points. */
  crown: { x: 12, y: 0 },
  /** The Judge's raised sign (judge-48-sign-up): its left and right edges and its middle row. */
  sign: { left: 28, right: 36, y: 12 },
} as const

/**
 * Wide (from 1100 px): 244 x 148. The Host stands left of the pans with his finger on the cake's
 * middle row, the Judge right of them, both on the same floor; the pans span 38 to 204, so no
 * piece ever stands in front of them. The bubble sits in the stage above the Host's head, the
 * result panel beside the stage at the raised sign.
 */
export const DUEL_WIDE: DuelLayout = {
  name: 'wide',
  width: 244,
  height: 148,
  cakeCenter: { x: 121, y: 83 },
  pivot: { x: 121, y: 113 },
  shared: true,
  piecesBetween: [37, 206],
  host: { x: 2, y: 60 },
  judge: { x: 206, y: 61 },
  // In the stage above the Host's head, its tail down to his crown. The box ends left of column
  // 62: the widest cake starts at 65 and the knife parked on its edge reaches 62, so the bubble
  // never covers the cake, the aiming line or the knife.
  bubble: { anchor: { x: 15, y: 59 }, side: 'above', box: { x: 1, y: 2, width: 60, height: 55 } },
  panel: { anchor: { x: 244, y: 73 }, side: 'right' },
}

/**
 * Tall (phones and narrow windows): 180 x 208. The Host and the Judge stand in a band over the
 * plate, the cap's room above the Host's head; the bubble and then the result panel sit in the
 * band between them. The largest plate's knife starts below the band, and pieces on the pans never
 * reach up into it (110 px above the pivot at most).
 */
export const DUEL_TALL: DuelLayout = {
  name: 'tall',
  width: 180,
  height: 208,
  cakeCenter: { x: 90, y: 146 },
  pivot: { x: 90, y: 176 },
  shared: true,
  host: { x: 1, y: 16 },
  judge: { x: 142, y: 17 },
  // Beside his face: the tail (six pixels) reaches from column 30 to his cheek at 23; the box
  // ends above his pointing finger (row 38) and left of the Judge (column 142).
  bubble: { anchor: { x: 23, y: 27 }, side: 'right', box: { x: 30, y: 6, width: 110, height: 31 } },
  panel: { anchor: { x: 147, y: 30 }, side: 'left', box: { x: 35, y: 1, width: 106, height: 62 } },
}

export const PHONE_LAYOUT: StageLayout = { width: 180, height: 320, cakeCenter: { x: 90, y: 110 }, pivot: { x: 90, y: 288 } }
export const HOST_LAYOUT: StageLayout = { width: 320, height: 180, cakeCenter: { x: 160, y: 90 }, pivot: { x: 160, y: 150 } }

export interface PreparedCake {
  cake: Cake
  seed: number
  cakeGrid: PixelGrid
  plate: PixelGrid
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
    cakeGrid: cakeGrid(cake),
    plate: plate.grid,
    origin,
    plateAt: { x: origin.x + plate.offsetX, y: origin.y + plate.offsetY },
  }
}

export interface PreparedCut {
  cut: number
  result: CutResult
  /** The pieces, trimmed to their own pixels; null when the cut leaves nothing on that side. */
  left: Piece | null
  right: Piece | null
}

/** Everything about one cut: the counts, the verdict (from judgeCut) and the two pieces. */
export function prepareCut(p: PreparedCake, cut: number): PreparedCut {
  const counts = splitAt(p.cake, cut)
  const { left, right } = cutPieces(p.cake, cut, p.cakeGrid)
  return { cut, result: judgeCut(counts.left, counts.right), left, right }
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

/** Where each piece rests on its pan: centered on the pan, its lowest row on the dish, kept inside the stage. */
export function piecesOnPans(layout: StageLayout, tilt: number, c: PreparedCut): { left: Point; right: Point } {
  const p = pans(layout, tilt)
  const put = (pan: PanPlacement, piece: Piece | null): Point => {
    if (!piece) return { x: pan.centerX, y: pan.restY }
    const { width: w, height: h } = piece.grid
    const [from, to] = layout.piecesBetween ?? [2, layout.width - 2]
    const x = Math.max(from, Math.min(to - w, pan.centerX - Math.floor(w / 2)))
    return { x, y: pan.restY - h + 1 }
  }
  return { left: put(p.left, c.left), right: put(p.right, c.right) }
}

/** Where each piece sits while still on the plate: its place in the whole cake. */
export function piecesOnPlate(p: PreparedCake, c: PreparedCut): { left: Point; right: Point } {
  const at = (piece: Piece | null): Point => (piece ? { x: p.origin.x + piece.dx, y: p.origin.y + piece.dy } : { x: p.origin.x, y: p.origin.y })
  return { left: at(c.left), right: at(c.right) }
}

export function drawPieces(ctx: CanvasRenderingContext2D, c: PreparedCut, at: { left: Point; right: Point }, palette: Palette): void {
  if (c.left) drawGrid(ctx, c.left.grid, at.left.x, at.left.y, palette)
  if (c.right) drawGrid(ctx, c.right.grid, at.right.x, at.right.y, palette)
}

export function fillStage(ctx: CanvasRenderingContext2D, layout: StageLayout, palette: Palette): void {
  ctx.fillStyle = resolveColor(palette, 'stage')
  ctx.fillRect(0, 0, layout.width, layout.height)
}

export function drawPlate(ctx: CanvasRenderingContext2D, p: PreparedCake, palette: Palette): void {
  drawGrid(ctx, p.plate, p.plateAt.x, p.plateAt.y, palette)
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
  drawPieces(ctx, c, piecesOnPans(layout, c.result.tilt, c), palette)
}

/**
 * Rows covered by the settled reveal (both pieces on the tipped scale, down to the scale's foot),
 * as [top, bottom) in virtual pixels. Lets a page check that the whole result is in view.
 */
export function revealRows(layout: StageLayout, c: PreparedCut): { top: number; bottom: number } {
  const at = piecesOnPans(layout, c.result.tilt, c)
  const panTop = Math.min(...Object.values(pans(layout, c.result.tilt)).map((p) => p.at.y))
  const top = Math.min(panTop, c.left ? at.left.y : panTop, c.right ? at.right.y : panTop)
  const base = sprite('scale-base')
  return { top, bottom: layout.pivot.y - BASE_ANCHOR.y + base.height }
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

/* ---------- The duel: the cast, both cuts, the cap ---------- */

/** How the Host and the Judge stand in a frame. */
export interface CastPose {
  /** His own cut has been revealed: the pointing finger one pixel lower. */
  fingerDown: boolean
  /** Top of the cap above him (stage rows), or null when he does not wear it. */
  capY: number | null
  /** The verdict is known: the Judge lifts his sign. */
  signUp: boolean
}

/** The row the cap rests on when the Host wears it. */
export function capRestY(layout: DuelLayout): number {
  return layout.host.y + HOST_CAP_AT.y
}

export function drawCast(ctx: CanvasRenderingContext2D, layout: DuelLayout, pose: CastPose, palette: Palette): void {
  drawSprite(ctx, pose.fingerDown ? 'host-48-finger-down' : 'host-48', layout.host.x, layout.host.y, palette)
  if (pose.capY !== null) drawSprite(ctx, 'host-cap', layout.host.x + HOST_CAP_AT.x, pose.capY, palette)
  drawSprite(ctx, pose.signUp ? 'judge-48-sign-up' : 'judge-48', layout.judge.x, layout.judge.y, palette)
}

/** The cap's fall: accelerating from above the stage onto his hair, then a 3 px bounce. */
export function capDropY(layout: DuelLayout, elapsed: number): number {
  const rest = capRestY(layout)
  const start = -sprite('host-cap').height - 4
  const fall = TIMING.capDrop
  if (elapsed < fall) return tweenPx(start, rest, progress(elapsed, 0, fall), easing.in)
  if (elapsed < fall + CAP_BOUNCE.up) return tweenPx(rest, rest - 3, progress(elapsed, fall, CAP_BOUNCE.up), easing.out)
  if (elapsed < fall + CAP_BOUNCE.up + CAP_BOUNCE.down) return tweenPx(rest - 3, rest, progress(elapsed, fall + CAP_BOUNCE.up, CAP_BOUNCE.down), easing.in)
  return rest
}

export const CAP_BOUNCE = { up: 90, down: 110 } as const
/** How long the chalk dust falls after the cap lands. */
export const DUST_MS = 640

/**
 * Chalk dust from the brim when the cap lands: a few specks thrown out to both sides that fall
 * and are gone. Whole pixels, two palette colors, nothing fades: each speck simply stops being
 * drawn. `elapsed` counts from the landing.
 */
export function drawDust(ctx: CanvasRenderingContext2D, layout: DuelLayout, elapsed: number, palette: Palette): void {
  if (elapsed < 0 || elapsed >= DUST_MS) return
  const cap = sprite('host-cap')
  const brimY = capRestY(layout) + cap.height - 2
  const left = layout.host.x + HOST_CAP_AT.x
  const right = left + cap.width
  const t = elapsed / 1000
  DUST.forEach((d, i) => {
    if (elapsed > d.life) return
    const x0 = d.vx < 0 ? left + 1 : right - 2
    const x = Math.round(x0 + d.vx * t)
    const y = Math.round(brimY + d.vy * t + 0.5 * 220 * t * t)
    ctx.fillStyle = resolveColor(palette, i % 3 === 0 ? 'plate' : 'muted')
    ctx.fillRect(x, y, d.w, 1)
  })
}

/** The specks: horizontal and vertical speed in pixels per second, width, and how long each lasts. */
const DUST: ReadonlyArray<{ vx: number; vy: number; w: number; life: number }> = [
  { vx: -26, vy: -30, w: 2, life: 560 },
  { vx: -18, vy: -46, w: 1, life: 640 },
  { vx: -34, vy: -12, w: 1, life: 480 },
  { vx: -12, vy: -20, w: 2, life: 600 },
  { vx: 24, vy: -34, w: 2, life: 580 },
  { vx: 16, vy: -50, w: 1, life: 640 },
  { vx: 32, vy: -16, w: 1, life: 500 },
  { vx: 10, vy: -24, w: 2, life: 620 },
]

/** The rows above the plate where the YOU and HOST labels go. */
function labelTop(p: PreparedCake, font: FontDef): number {
  return p.plateAt.y - (font.capHeight + 9) - 1
}

/**
 * Both cuts on the intact cake, labelled: YOU and HOST, each label beside its own line on the
 * side away from the other line, or one label "YOU + HOST" when the cuts are the same. Drawn in
 * the virtual frame (pixel text); the lines themselves are drawn on top by drawDuelLines.
 */
export function drawCutLabels(ctx: CanvasRenderingContext2D, p: PreparedCake, you: number, host: number, font: FontDef, palette: Palette): void {
  const top = labelTop(p, font)
  const xYou = p.origin.x + you
  const xHost = p.origin.x + host
  if (you === host) {
    drawLabel(ctx, 'YOU + HOST', xYou, top, font, palette, 'text', 'border', 'center')
    return
  }
  const youLeft = you < host
  drawLabel(ctx, 'YOU', xYou + (youLeft ? 0 : 1), top, font, palette, 'text', 'border', youLeft ? 'right' : 'left')
  drawLabel(ctx, 'HOST', xHost + (youLeft ? 1 : 0), top, font, palette, 'danger', 'on-danger', youLeft ? 'left' : 'right')
}

/**
 * The two cut lines at device resolution, across the plate: the visitor's solid in `outline`
 * (like the aiming line), the Host's dashed in `danger`. Different colors and different patterns,
 * so they read apart without color. The same cut is one solid line.
 */
export function drawDuelLines(ctx: CanvasRenderingContext2D, p: PreparedCake, you: number, host: number, deviceScale: number, palette: Palette): void {
  drawCutLine(ctx, p, you, deviceScale, palette)
  if (host === you) return
  const x = (p.origin.x + host) * deviceScale
  const half = Math.max(1, Math.floor(deviceScale / 3))
  const top = (p.plateAt.y + 1) * deviceScale
  const bottom = (p.plateAt.y + p.plate.height - 1) * deviceScale
  const dash = 4 * deviceScale
  const gap = 3 * deviceScale
  ctx.fillStyle = resolveColor(palette, 'danger')
  for (let y = top; y < bottom; y += dash + gap) ctx.fillRect(Math.round(x - half), y, half * 2, Math.min(dash, bottom - y))
}
