/**
 * The playable Half Baked demo on the phone stage. Client-side only, no networking.
 *
 * Input
 * - Touch: the cut follows the finger and can be adjusted until the finger is released, which
 *   cuts. The cut line just above the fingertip is drawn emphasized so the finger does not hide
 *   it. A vertical swipe still scrolls the page (the browser cancels the touch, nothing is cut).
 * - Mouse: move to aim, click to cut.
 * - Keyboard: the stage is a slider. Arrow keys move one column (Shift: five), Home/End jump to the
 *   edges, Enter or Space cuts.
 * The cut always sits on a column boundary.
 *
 * Reveal: knife, the halves separate, travel to the pans, the scale tips one fixed step at a time,
 * then the result. Under prefers-reduced-motion the end state is shown directly. Every number,
 * the tilt and the reaction come from judgeCut (scoring.ts).
 */
import { easing, prefersReducedMotion, progress, TIMING, tweenPx } from '../profile/motion.ts'
import { PixelStage } from '../profile/pixel-stage.ts'
import { clearTextCache, redrawWhenFontsLoad } from '../profile/pixel-text.ts'
import { drawTextBlock, type StageTextLine } from '../profile/stage-ui.ts'
import { currentFont, currentPalette, fontReady, onThemeChange } from '../profile/theme.ts'
import { drawGrid } from '../profile/sprites/bank.ts'
import { generateCake } from './cake.ts'
import { reactionLine } from './lines.ts'
import { describeCut, type CutResult } from './scoring.ts'
import {
  PHONE_LAYOUT,
  drawCutLine,
  drawKnife,
  drawPlate,
  drawScale,
  drawTouchMarker,
  fillStage,
  knifeRestY,
  piecesOnPans,
  prepareCake,
  prepareCut,
  type Point,
  type PreparedCake,
  type PreparedCut,
} from './scene.ts'

export interface DemoElements {
  /** Element the stage canvas is put in. */
  stageHost: HTMLElement
  /** Polite live region: the result sentence. */
  status: HTMLElement
  /** The reaction line. */
  reaction: HTMLElement
  newCake: HTMLButtonElement
  /** Instructions, referenced by aria-describedby. */
  hint: HTMLElement
}

export interface DemoOptions {
  seed?: number
  maxHeight?: () => number
}

type State = 'aim' | 'reveal' | 'done'

const LAYOUT = PHONE_LAYOUT

export function randomSeed(): number {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return (a[0] as number) % 1_000_000
}

export class HalfBakedDemo {
  private readonly el: DemoElements
  private readonly stage: PixelStage
  private prepared!: PreparedCake
  private cut = 0
  private state: State = 'aim'
  private touchY: number | null = null
  private activePointer: number | null = null
  private mousePressed = false
  private cutData: PreparedCut | null = null
  private revealStart = 0
  private reduced = false
  private raf = 0
  private focusAfterReveal = false

  constructor(el: DemoElements, options: DemoOptions = {}) {
    this.el = el
    this.stage = new PixelStage(el.stageHost, {
      width: LAYOUT.width,
      height: LAYOUT.height,
      maxHeight: options.maxHeight,
      className: 'half-baked__canvas',
    })
    const c = this.stage.canvas
    c.tabIndex = 0
    c.setAttribute('role', 'slider')
    c.setAttribute('aria-label', 'Knife position')
    c.setAttribute('aria-describedby', el.hint.id)
    c.setAttribute('aria-orientation', 'horizontal')
    c.addEventListener('keydown', (e) => this.onKey(e))
    c.addEventListener('pointerdown', (e) => this.onPointerDown(e))
    c.addEventListener('pointermove', (e) => this.onPointerMove(e))
    c.addEventListener('pointerup', (e) => this.onPointerUp(e))
    c.addEventListener('pointercancel', (e) => this.onPointerCancel(e))
    c.addEventListener('contextmenu', (e) => e.preventDefault())
    this.stage.overlay = (ctx, choice) => {
      if (this.state === 'aim' || (this.state === 'reveal' && this.elapsed() < TIMING.knife && !this.reduced)) {
        drawCutLine(ctx, this.prepared, this.cut, choice.deviceScale, currentPalette())
        if (this.state === 'aim' && this.touchY !== null) {
          drawTouchMarker(ctx, this.prepared, this.cut, this.touchY, choice.deviceScale, currentPalette())
        }
      }
    }
    el.newCake.addEventListener('click', () => {
      const hadFocus = document.activeElement === el.newCake
      this.newCake()
      if (hadFocus) this.stage.canvas.focus()
    })
    onThemeChange(() => {
      clearTextCache()
      void fontReady().then(() => {
        clearTextCache()
        this.draw()
      })
      this.draw()
    })
    this.newCake(options.seed)
    void fontReady().then(() => {
      clearTextCache()
      this.draw()
    })
    redrawWhenFontsLoad(() => this.draw())
  }

  /** Starts a new round with a new (or given) cake. */
  newCake(seed: number = randomSeed()): void {
    cancelAnimationFrame(this.raf)
    this.prepared = prepareCake(generateCake(seed), LAYOUT)
    this.cut = Math.floor(this.prepared.cake.width / 2)
    this.state = 'aim'
    this.cutData = null
    this.touchY = null
    this.activePointer = null
    this.mousePressed = false
    this.el.status.textContent = ''
    this.el.reaction.textContent = ''
    this.el.newCake.hidden = true
    const host = this.el.stageHost
    host.dataset.seed = String(seed)
    host.dataset.originX = String(this.prepared.origin.x)
    host.dataset.originY = String(this.prepared.origin.y)
    host.dataset.cakeWidth = String(this.prepared.cake.width)
    host.dataset.cakeHeight = String(this.prepared.cake.height)
    this.syncAria()
    this.draw()
  }

  /* ---------- Input ---------- */

  private setCut(value: number): void {
    const w = this.prepared.cake.width
    const next = Math.max(0, Math.min(w, Math.round(value)))
    if (next !== this.cut) {
      this.cut = next
      this.syncAria()
    }
    this.draw()
  }

  private cutFromClient(clientX: number, clientY: number): { cut: number; y: number } {
    const v = this.stage.toVirtual(clientX, clientY)
    return { cut: v.x - this.prepared.origin.x, y: v.y }
  }

  private onKey(e: KeyboardEvent): void {
    if (this.state !== 'aim') return
    const big = e.shiftKey ? 5 : 1
    let handled = true
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        this.setCut(this.cut - big)
        break
      case 'ArrowRight':
      case 'ArrowUp':
        this.setCut(this.cut + big)
        break
      case 'PageDown':
        this.setCut(this.cut - 10)
        break
      case 'PageUp':
        this.setCut(this.cut + 10)
        break
      case 'Home':
        this.setCut(0)
        break
      case 'End':
        this.setCut(this.prepared.cake.width)
        break
      case 'Enter':
      case ' ':
        this.focusAfterReveal = true
        this.commit()
        break
      default:
        handled = false
    }
    if (handled) e.preventDefault()
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.state !== 'aim') return
    const { cut, y } = this.cutFromClient(e.clientX, e.clientY)
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      this.mousePressed = true
      this.setCut(cut)
      return
    }
    this.activePointer = e.pointerId
    this.touchY = y
    this.setCut(cut)
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.state !== 'aim') return
    const { cut, y } = this.cutFromClient(e.clientX, e.clientY)
    if (e.pointerType === 'mouse') {
      this.setCut(cut)
      return
    }
    if (e.pointerId !== this.activePointer) return
    this.touchY = y
    this.setCut(cut)
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.state !== 'aim') return
    if (e.pointerType === 'mouse') {
      if (!this.mousePressed) return
      this.mousePressed = false
      this.setCut(this.cutFromClient(e.clientX, e.clientY).cut)
      this.focusAfterReveal = false
      this.commit()
      return
    }
    if (e.pointerId !== this.activePointer) return
    this.activePointer = null
    this.setCut(this.cutFromClient(e.clientX, e.clientY).cut)
    this.touchY = null
    this.focusAfterReveal = false
    this.commit()
  }

  private onPointerCancel(e: PointerEvent): void {
    if (e.pointerId !== this.activePointer) return
    // The browser took the gesture (a vertical scroll): no cut.
    this.activePointer = null
    this.touchY = null
    this.draw()
  }

  private syncAria(): void {
    const c = this.stage.canvas
    const w = this.prepared.cake.width
    c.setAttribute('aria-valuemin', '0')
    c.setAttribute('aria-valuemax', String(w))
    c.setAttribute('aria-valuenow', String(this.cut))
    c.setAttribute('aria-valuetext', `Column ${this.cut} of ${w}`)
    this.el.stageHost.dataset.cut = String(this.cut)
    this.el.stageHost.dataset.state = this.state
  }

  /* ---------- The cut and the reveal ---------- */

  private commit(): void {
    if (this.state !== 'aim') return
    this.cutData = prepareCut(this.prepared, this.cut)
    this.state = 'reveal'
    this.reduced = prefersReducedMotion()
    this.revealStart = performance.now()
    this.stage.canvas.setAttribute('aria-disabled', 'true')
    const r = this.cutData.result
    const host = this.el.stageHost
    host.dataset.state = 'reveal'
    host.dataset.left = String(r.left)
    host.dataset.right = String(r.right)
    host.dataset.tilt = String(r.tilt)
    this.loop()
  }

  private elapsed(): number {
    return performance.now() - this.revealStart
  }

  /** Durations of the reveal phases; all zero under reduced motion except the hold. */
  private phases(result: CutResult): { knife: number; separate: number; travel: number; tilt: number; total: number } {
    if (this.reduced) return { knife: 0, separate: 0, travel: 0, tilt: 0, total: 0 }
    const knife = TIMING.knife
    const separate = TIMING.separate
    const travel = TIMING.travel
    const tilt = Math.abs(result.tilt) * TIMING.tiltStep
    return { knife, separate, travel, tilt, total: knife + separate + travel + tilt }
  }

  private loop(): void {
    cancelAnimationFrame(this.raf)
    const tick = (): void => {
      this.draw()
      if (this.state !== 'reveal' || !this.cutData) return
      const ph = this.phases(this.cutData.result)
      const t = this.elapsed()
      if (t >= ph.total && !this.el.status.textContent) this.announce()
      if (t >= ph.total + TIMING.hold) {
        this.finish()
        return
      }
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  private announce(): void {
    if (!this.cutData) return
    const r = this.cutData.result
    this.el.status.textContent = `${describeCut(r)} Left half: ${r.left} pixels. Right half: ${r.right} pixels.`
    this.el.reaction.textContent = reactionLine(r, this.prepared.seed)
  }

  private finish(): void {
    this.state = 'done'
    this.el.stageHost.dataset.state = 'done'
    this.stage.canvas.removeAttribute('aria-disabled')
    this.el.newCake.hidden = false
    if (this.focusAfterReveal && document.activeElement === this.stage.canvas) {
      // Scroll only as far as needed, so the result on the stage stays in view.
      this.el.newCake.focus({ preventScroll: true })
      this.el.newCake.scrollIntoView({ block: 'nearest' })
    }
    this.draw()
  }

  /* ---------- Drawing ---------- */

  private draw(): void {
    const ctx = this.stage.ctx
    const palette = currentPalette()
    const font = currentFont()
    const p = this.prepared
    fillStage(ctx, LAYOUT, palette)

    if (this.state === 'aim' || !this.cutData) {
      drawPlate(ctx, p, palette, true)
      drawScale(ctx, LAYOUT, 0, palette)
      drawGrid(ctx, p.cakeGrid, p.origin.x, p.origin.y, palette)
      // The knife stays parked above the plate, so it never hides a cake pixel.
      drawKnife(ctx, p.origin.x + this.cut, knifeRestY(p), palette)
      // A prompt in the empty space between the plate and the scale.
      const promptTop = p.plateAt.y + p.plate.height + 10
      drawTextBlock(
        ctx,
        [{ text: 'Cut it in half.' }, { text: 'Aim, then cut.', color: 'text-muted' }],
        LAYOUT.width / 2,
        promptTop,
        font,
        palette,
      )
      this.stage.present()
      return
    }

    const c = this.cutData
    const r = c.result
    const ph = this.phases(r)
    const t = this.reduced ? Number.POSITIVE_INFINITY : this.elapsed()
    const tKnife = t
    const tSep = t - ph.knife
    const tTravel = tSep - ph.separate
    const tTilt = tTravel - ph.travel

    // Tilt: one fixed step at a time towards the final step.
    const stepsDone = tTilt <= 0 ? 0 : Math.min(Math.abs(r.tilt), Math.floor(tTilt / TIMING.tiltStep) + 1)
    const tilt = Math.sign(r.tilt) * (this.reduced ? Math.abs(r.tilt) : stepsDone)

    drawPlate(ctx, p, palette, false)
    drawScale(ctx, LAYOUT, tilt, palette)

    // Piece positions: on the cake, separated, travelling, then riding the pans.
    const gap = 5
    const startL: Point = { x: p.origin.x, y: p.origin.y }
    const startR: Point = { x: p.origin.x + c.cut, y: p.origin.y }
    const sepL: Point = { x: startL.x - gap, y: startL.y }
    const sepR: Point = { x: startR.x + gap, y: startR.y }
    const level = piecesOnPans(LAYOUT, 0, c)
    const tilted = piecesOnPans(LAYOUT, tilt, c)
    let left: Point
    let right: Point
    if (tTravel <= 0) {
      const s = progress(tSep, 0, ph.separate)
      left = { x: tweenPx(startL.x, sepL.x, s, easing.out), y: startL.y }
      right = { x: tweenPx(startR.x, sepR.x, s, easing.out), y: startR.y }
    } else if (tTilt <= 0) {
      const s = progress(tTravel, 0, ph.travel)
      left = { x: tweenPx(sepL.x, level.left.x, s), y: tweenPx(sepL.y, level.left.y, s) }
      right = { x: tweenPx(sepR.x, level.right.x, s), y: tweenPx(sepR.y, level.right.y, s) }
    } else {
      left = tilted.left
      right = tilted.right
    }
    if (c.leftWidth > 0) drawGrid(ctx, c.left, left.x, left.y, palette)
    if (c.rightWidth > 0) drawGrid(ctx, c.right, right.x, right.y, palette)

    if (tKnife < ph.knife) {
      // The knife slashes down through the cake along the cut.
      const from = knifeRestY(p)
      const to = p.plateAt.y + p.plate.height - 2
      drawKnife(ctx, p.origin.x + c.cut, tweenPx(from, to, progress(tKnife, 0, ph.knife), easing.in), palette)
    }

    if (t >= ph.total) {
      const lines: StageTextLine[] = [
        { text: r.exact ? 'Perfect' : r.almost ? 'Almost' : 'You cut', color: 'text-muted' },
        { text: `${r.leftPct}/${r.rightPct}`, scale: 2 },
        { text: r.heavier === null ? 'Exactly equal' : `${r.heavier === 'left' ? 'Left' : 'Right'} half heavier`, color: 'text-muted' },
      ]
      drawTextBlock(ctx, lines, LAYOUT.width / 2, 6, font, palette)
    }
    this.stage.present()
  }
}
