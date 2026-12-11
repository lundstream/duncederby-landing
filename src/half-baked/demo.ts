/**
 * The playable Half Baked demo. Client-side only, no networking.
 *
 * Input
 * - Touch: the cut follows the finger and can be adjusted until the finger is released, which
 *   cuts. The cut line just above the fingertip is drawn emphasized so the finger does not hide
 *   it. A vertical swipe still scrolls the page (the browser cancels the touch, nothing is cut).
 * - Mouse: move to aim, click to cut.
 * - Keyboard: the stage is a slider. Arrow keys move one column (Shift: five), Home/End jump to the
 *   edges, Enter or Space cuts.
 * The cut always sits on a column boundary. One instruction is shown for the input in use
 * (INSTRUCTIONS): touch or mouse by the last pointer used, the keyboard one only while the stage
 * has keyboard focus.
 *
 * Reveal: knife, the halves separate, travel to the pans, the scale tips one fixed step at a time,
 * a beat with the tipped scale alone (the scale tells the joke first), then the split, the reaction
 * and "One more cake" together. On a shared layout (DEMO_LAYOUT) the scale takes the plate's place
 * when the pieces leave it. Screen readers get the whole result in one live update when the cut is
 * made. Under prefers-reduced-motion the end state and the result are shown directly. Every
 * number, the tilt and the reaction come from judgeCut (scoring.ts). The page is never scrolled
 * from here.
 */
import { easing, prefersReducedMotion, progress, TIMING, tweenPx } from '../profile/motion.ts'
import { PixelStage, type ScaleChoice } from '../profile/pixel-stage.ts'
import { currentPalette, onThemeChange } from '../profile/theme.ts'
import { drawGrid } from '../profile/sprites/bank.ts'
import { generateCake } from './cake.ts'
import { reactionLine } from './lines.ts'
import { resultSentence, scoringDetail, splitParts, type CutResult } from './scoring.ts'
import {
  DEMO_LAYOUT,
  drawCutLine,
  drawKnife,
  drawPieces,
  drawPlate,
  drawScale,
  drawTouchMarker,
  fillStage,
  knifeRestY,
  piecesOnPans,
  piecesOnPlate,
  prepareCake,
  prepareCut,
  revealRows,
  type Point,
  type PreparedCake,
  type PreparedCut,
  type StageLayout,
} from './scene.ts'

export interface DemoElements {
  /** Element the stage canvas is put in. */
  stageHost: HTMLElement
  /** Polite live region, visually hidden: the whole result, announced once when the cut is made. */
  status: HTMLElement
  /** The visible result, hidden until the scale has told the joke. */
  outcome: HTMLElement
  /** The split, large: "33 / 67", "Almost 50/50 · right heavier" or "Perfect 50/50". */
  split: HTMLElement
  /** The reaction line, directly under the split. */
  reaction: HTMLElement
  /** "One more cake". */
  newCake: HTMLButtonElement
  /** The "How it's scored" disclosure and its text. */
  how: HTMLDetailsElement
  detail: HTMLElement
  /** Instructions, referenced by aria-describedby. */
  hint: HTMLElement
}

export interface DemoOptions {
  seed?: number
  /** Stage layout; DEMO_LAYOUT (plate and scale share one space) by default. */
  layout?: StageLayout
  maxHeight?: () => number
  /** Called after the stage changes its scale (for page art that must match it). */
  onFit?: (choice: ScaleChoice) => void
}

type State = 'aim' | 'reveal' | 'done'

/**
 * The one instruction next to the cake, for the input in use. The keyboard one shows only while
 * the stage has keyboard focus; otherwise the last pointer used (at first: a coarse pointer means
 * touch) decides.
 */
export const INSTRUCTIONS = {
  touch: 'Drag to aim. Release to cut.',
  mouse: 'Move to aim. Click to cut.',
  keyboard: 'Arrow keys to aim. Enter to cut.',
} as const
type InputKind = keyof typeof INSTRUCTIONS

/** How far each piece slides away from the cut before travelling to its pan. */
const SEPARATION = 5

export function randomSeed(): number {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return (a[0] as number) % 1_000_000
}

export class HalfBakedDemo {
  private readonly el: DemoElements
  private readonly layout: StageLayout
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
  private pointerKind: 'touch' | 'mouse' = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'
  private keyboardFocus = false

  constructor(el: DemoElements, options: DemoOptions = {}) {
    this.el = el
    this.layout = options.layout ?? DEMO_LAYOUT
    this.stage = new PixelStage(el.stageHost, {
      width: this.layout.width,
      height: this.layout.height,
      maxHeight: options.maxHeight,
      onFit: options.onFit,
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
    // Keyboard focus (focus-visible) swaps in the keyboard instruction; a pointer focus does not.
    c.addEventListener('focus', () => {
      this.keyboardFocus = c.matches(':focus-visible')
      this.syncHint()
    })
    c.addEventListener('blur', () => {
      this.keyboardFocus = false
      this.syncHint()
    })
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
      if (hadFocus) this.stage.canvas.focus({ preventScroll: true })
    })
    onThemeChange(() => this.draw())
    const host = el.stageHost
    host.dataset.stageWidth = String(this.layout.width)
    host.dataset.stageHeight = String(this.layout.height)
    this.syncHint()
    this.newCake(options.seed)
  }

  /** The stage's current scale. */
  get stageChoice(): ScaleChoice {
    return this.stage.choice
  }

  /** Shows the one instruction that fits the input in use. */
  private syncHint(): void {
    const kind: InputKind = this.keyboardFocus ? 'keyboard' : this.pointerKind
    if (this.el.hint.dataset.input === kind) return
    this.el.hint.textContent = INSTRUCTIONS[kind]
    this.el.hint.dataset.input = kind
  }

  /** The last pointer used decides between touch and mouse; pressing with it ends keyboard help. */
  private usePointer(e: PointerEvent): void {
    this.pointerKind = e.pointerType === 'mouse' ? 'mouse' : 'touch'
    if (e.type === 'pointerdown') this.keyboardFocus = false
    this.syncHint()
  }

  /** Starts a new round with a new (or given) cake. */
  newCake(seed: number = randomSeed()): void {
    cancelAnimationFrame(this.raf)
    this.prepared = prepareCake(generateCake(seed), this.layout)
    this.cut = Math.floor(this.prepared.cake.width / 2)
    this.state = 'aim'
    this.cutData = null
    this.touchY = null
    this.activePointer = null
    this.mousePressed = false
    this.el.status.textContent = ''
    this.el.outcome.hidden = true
    this.el.outcome.removeAttribute('data-kind')
    this.el.split.textContent = ''
    this.el.reaction.textContent = ''
    this.el.detail.textContent = ''
    this.el.how.open = false
    this.el.hint.hidden = false
    const host = this.el.stageHost
    const p = this.prepared
    host.dataset.seed = String(seed)
    host.dataset.originX = String(p.origin.x)
    host.dataset.originY = String(p.origin.y)
    host.dataset.cakeWidth = String(p.cake.width)
    host.dataset.cakeHeight = String(p.cake.height)
    // Rows the aiming scene covers: from the parked knife's tip to the bottom of the plate.
    host.dataset.aimTop = String(knifeRestY(p))
    host.dataset.aimBottom = String(p.plateAt.y + p.plate.height)
    for (const key of ['left', 'right', 'tilt', 'drawnTilt', 'revealTop', 'revealBottom']) delete host.dataset[key]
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
    if (!handled) return
    e.preventDefault()
    if (!this.keyboardFocus) {
      this.keyboardFocus = true
      this.syncHint()
    }
  }

  private onPointerDown(e: PointerEvent): void {
    this.usePointer(e)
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
    this.usePointer(e)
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
    // The instruction has done its job; the result takes its place.
    this.el.hint.hidden = true
    const r = this.cutData.result
    const rows = revealRows(this.layout, this.cutData)
    const host = this.el.stageHost
    host.dataset.state = 'reveal'
    host.dataset.left = String(r.left)
    host.dataset.right = String(r.right)
    host.dataset.tilt = String(r.tilt)
    host.dataset.revealTop = String(rows.top)
    host.dataset.revealBottom = String(rows.bottom)
    // Screen readers get the whole result at once, in one update, when the cut is made.
    this.el.status.textContent = `${resultSentence(r)} ${reactionLine(r, this.prepared.seed)}`
    this.loop()
  }

  private elapsed(): number {
    return performance.now() - this.revealStart
  }

  /**
   * Durations of the reveal phases. The beat is the tipped scale alone, before any number
   * appears. Under reduced motion everything is zero: the end state and the result at once.
   */
  private phases(result: CutResult): { knife: number; separate: number; travel: number; tilt: number; beat: number; total: number } {
    if (this.reduced) return { knife: 0, separate: 0, travel: 0, tilt: 0, beat: 0, total: 0 }
    const knife = TIMING.knife
    const separate = TIMING.separate
    const travel = TIMING.travel
    const tilt = Math.abs(result.tilt) * TIMING.tiltStep
    const beat = TIMING.beat
    return { knife, separate, travel, tilt, beat, total: knife + separate + travel + tilt + beat }
  }

  private loop(): void {
    cancelAnimationFrame(this.raf)
    const tick = (): void => {
      this.draw()
      if (this.state !== 'reveal' || !this.cutData) return
      if (this.elapsed() >= this.phases(this.cutData.result).total) {
        this.finish()
        return
      }
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  /** The scale has told the joke: now the numbers, the reaction and "One more cake", together. */
  private finish(): void {
    if (!this.cutData) return
    const r = this.cutData.result
    this.state = 'done'
    this.el.stageHost.dataset.state = 'done'
    this.stage.canvas.removeAttribute('aria-disabled')
    // "Almost 50/50 · right heavier": the parts are spans, so a narrow layout can stack them.
    const parts = splitParts(r)
    const span = (className: string, text: string): HTMLSpanElement => Object.assign(document.createElement('span'), { className, textContent: text })
    this.el.split.replaceChildren(span('result__split-main', parts.main))
    if (parts.side) this.el.split.append(span('result__split-sep', ' · '), span('result__split-side', parts.side))
    this.el.reaction.textContent = reactionLine(r, this.prepared.seed)
    this.el.detail.textContent = scoringDetail(r)
    this.el.outcome.dataset.kind = r.exact ? 'exact' : r.almost ? 'almost' : 'split'
    this.el.outcome.hidden = false
    if (this.focusAfterReveal && document.activeElement === this.stage.canvas) {
      // Never scroll from here: the layout keeps the result next to the stage.
      this.el.newCake.focus({ preventScroll: true })
    }
    this.draw()
  }

  /* ---------- Drawing ---------- */

  private draw(): void {
    const ctx = this.stage.ctx
    const palette = currentPalette()
    const layout = this.layout
    const p = this.prepared
    fillStage(ctx, layout, palette)

    if (this.state === 'aim' || !this.cutData) {
      drawPlate(ctx, p, palette)
      if (!layout.shared) drawScale(ctx, layout, 0, palette)
      drawGrid(ctx, p.cakeGrid, p.origin.x, p.origin.y, palette)
      // The knife stays parked above the plate, so it never hides a cake pixel.
      drawKnife(ctx, p.origin.x + this.cut, knifeRestY(p), palette)
      this.stage.present()
      return
    }

    const c = this.cutData
    const r = c.result
    const ph = this.phases(r)
    const t = this.reduced ? Number.POSITIVE_INFINITY : this.elapsed()
    const tSep = t - ph.knife
    const tTravel = tSep - ph.separate
    const tTilt = tTravel - ph.travel

    // Tilt: one fixed step at a time towards the final step.
    const stepsDone = tTilt <= 0 ? 0 : Math.min(Math.abs(r.tilt), Math.floor(tTilt / TIMING.tiltStep) + 1)
    const tilt = Math.sign(r.tilt) * (this.reduced ? Math.abs(r.tilt) : stepsDone)

    // On a shared layout the plate is there until the pieces leave it; then the scale is.
    const onPlate = tTravel <= 0
    if (!layout.shared || onPlate) drawPlate(ctx, p, palette)
    if (!layout.shared || !onPlate) drawScale(ctx, layout, tilt, palette)
    this.el.stageHost.dataset.drawnTilt = String(tilt)

    if (tSep <= 0) {
      // The knife slashes down through the whole cake along the cut.
      drawGrid(ctx, p.cakeGrid, p.origin.x, p.origin.y, palette)
      const from = knifeRestY(p)
      const to = p.plateAt.y + p.plate.height - 2
      drawKnife(ctx, p.origin.x + c.cut, tweenPx(from, to, progress(t, 0, ph.knife), easing.in), palette)
      this.stage.present()
      return
    }

    // Piece positions: on the plate, separated, travelling, then riding the pans.
    const start = piecesOnPlate(p, c)
    const sep = { left: { x: start.left.x - SEPARATION, y: start.left.y }, right: { x: start.right.x + SEPARATION, y: start.right.y } }
    const level = piecesOnPans(layout, 0, c)
    let at: { left: Point; right: Point }
    if (tTravel <= 0) {
      const s = progress(tSep, 0, ph.separate)
      at = {
        left: { x: tweenPx(start.left.x, sep.left.x, s, easing.out), y: start.left.y },
        right: { x: tweenPx(start.right.x, sep.right.x, s, easing.out), y: start.right.y },
      }
    } else if (tTilt <= 0) {
      const s = progress(tTravel, 0, ph.travel)
      at = {
        left: { x: tweenPx(sep.left.x, level.left.x, s), y: tweenPx(sep.left.y, level.left.y, s) },
        right: { x: tweenPx(sep.right.x, level.right.x, s), y: tweenPx(sep.right.y, level.right.y, s) },
      }
    } else {
      at = piecesOnPans(layout, tilt, c)
    }
    drawPieces(ctx, c, at, palette)
    this.stage.present()
  }
}
