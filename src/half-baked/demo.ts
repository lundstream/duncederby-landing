/**
 * The playable Half Baked demo: the visitor against the Host, on one cake. Client-side only.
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
 * The duel. The Host's cut is fixed per cake (hostCut, from the seed alone) and never shown before
 * the visitor cuts; only the visitor's aiming line is drawn, and the Host stands still with one
 * brag in a bubble. After the cut:
 * 1. compare: both cuts on the intact cake, labelled YOU and HOST (solid and dashed, two colors);
 *    the Host lowers his pointing finger by one pixel;
 * 2. weigh: the knife, the visitor's halves separate, travel to the pans, the scale tips one step
 *    at a time, a beat with the tipped scale alone;
 * 3. verdict: the Judge lifts his sign, the result panel beside it shows both splits and the
 *    verdict, the reaction line and "How it's scored" appear under the stage; onVerdict runs (the
 *    tally);
 * 4. the cap: if the visitor won, the cap drops onto the Host with a little chalk dust, and he
 *    keeps it until the next cake.
 * "One more cake" is there from the moment of the cut and starts the next cake at once. Screen
 * readers get the whole outcome in one live update when the cut is made. Under reduced motion the
 * final state, the cap included, is shown at once. Every number comes from judgeCut and judgeDuel.
 * The page is never scrolled from here.
 */
import { easing, prefersReducedMotion, progress, TIMING, tweenPx } from '../profile/motion.ts'
import { PixelStage, type ScaleChoice } from '../profile/pixel-stage.ts'
import { redrawWhenFontsLoad } from '../profile/pixel-text.ts'
import { drawGrid } from '../profile/sprites/bank.ts'
import { currentFont, currentPalette, onThemeChange } from '../profile/theme.ts'
import { generateCake, type Cake } from './cake.ts'
import { duelDetail, duelSentence, judgeDuel, panelSplit, type DuelResult } from './duel.ts'
import { HOST_BRAGS, hostBrag, hostCut, type HostCut } from './host.ts'
import { reactionLine } from './lines.ts'
import type { CutResult } from './scoring.ts'
import {
  CAP_BOUNCE,
  DUEL_TALL,
  DUST_MS,
  capDropY,
  capRestY,
  drawCast,
  drawCutLabels,
  drawCutLine,
  drawDuelLines,
  drawDust,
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
  type CastPose,
  type DuelLayout,
  type OverlaySpot,
  type Point,
  type PreparedCake,
  type PreparedCut,
} from './scene.ts'

export interface DemoElements {
  /** Element the stage canvas is put in. */
  stageHost: HTMLElement
  /** The positioned box the bubble and the panel are placed in (contains the stage). */
  scene: HTMLElement
  /** Polite live region, visually hidden: the whole outcome, announced once when the cut is made. */
  status: HTMLElement
  /** Instructions, referenced by aria-describedby. */
  hint: HTMLElement
  /** The Host's speech bubble before the cut, and its text. */
  bubble: HTMLElement
  brag: HTMLElement
  /** The result panel beside the Judge's sign: both splits and the verdict line. */
  panel: HTMLElement
  panelYou: HTMLElement
  panelHost: HTMLElement
  panelVerdict: HTMLElement
  /** Under the stage after the cut: the reaction, the explanation, "One more cake", "How it's scored". */
  outcome: HTMLElement
  reaction: HTMLElement
  explanation: HTMLElement
  newCake: HTMLButtonElement
  how: HTMLDetailsElement
  /** The lines behind "How it's scored", and the box for its small picture of both cuts. */
  detail: HTMLElement
  compare: HTMLElement
}

export interface DemoOptions {
  seed?: number
  /** Known cakes: the first one, then the next ones in order for "One more cake"; random after. */
  seeds?: readonly number[]
  /** The layout for the current viewport; read on every resize. DUEL_TALL by default. */
  layout?: () => DuelLayout
  /** Extra height limit for the stage in CSS px, for the layout in use. */
  maxHeight?: (layout: DuelLayout) => number
  /** Called after the stage changes its scale or layout. */
  onFit?: (choice: ScaleChoice) => void
  /**
   * Called exactly once per cake that was cut: when the verdict is shown, or when the next cake is
   * started before that (the visit's tally).
   */
  onVerdict?: (duel: DuelResult) => void
  /** Called when the cut is made, with the duel already decided (before anything is shown). */
  onCut?: (duel: DuelResult) => void
  /** Called when the verdict has been put on screen (the panel, the reaction and the controls). */
  onShown?: (duel: DuelResult) => void
  /** Called when a new cake is on the stage, ready to aim (the first one too). */
  onNewCake?: () => void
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

/** How long both cuts are shown on the intact cake before the knife goes through. */
export const COMPARE_MS = 1100
/** From the verdict to the cap starting to fall (the sign is up first). */
export const CAP_DELAY_MS = 160

/** How far each piece slides away from the cut before travelling to its pan. */
const SEPARATION = 5

export function randomSeed(): number {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return (a[0] as number) % 1_000_000
}

/** The reveal's moments in ms after the cut. Under reduced motion everything is at 0. */
export interface Timeline {
  compare: number
  knife: number
  separate: number
  travel: number
  tilt: number
  beat: number
  /** The Judge lifts his sign and the panel shows. */
  verdict: number
  /** The cap starts to fall, and lands; null when the Host does not get it. */
  capStart: number | null
  capLanded: number | null
  /** Everything has settled. */
  total: number
}

export function timeline(duel: DuelResult, reduced: boolean): Timeline {
  const winsCap = duel.winner === 'you'
  if (reduced) return { compare: 0, knife: 0, separate: 0, travel: 0, tilt: 0, beat: 0, verdict: 0, capStart: winsCap ? 0 : null, capLanded: winsCap ? 0 : null, total: 0 }
  const tilt = Math.abs(duel.you.tilt) * TIMING.tiltStep
  const verdict = COMPARE_MS + TIMING.knife + TIMING.separate + TIMING.travel + tilt + TIMING.beat
  const capStart = winsCap ? verdict + CAP_DELAY_MS : null
  const capLanded = capStart === null ? null : capStart + TIMING.capDrop
  const total = capLanded === null ? verdict : capLanded + Math.max(CAP_BOUNCE.up + CAP_BOUNCE.down, DUST_MS)
  return { compare: COMPARE_MS, knife: TIMING.knife, separate: TIMING.separate, travel: TIMING.travel, tilt, beat: TIMING.beat, verdict, capStart, capLanded, total }
}

export class HalfBakedDemo {
  private readonly el: DemoElements
  private readonly options: DemoOptions
  private layout: DuelLayout
  private readonly stage: PixelStage
  private cake!: Cake
  private prepared!: PreparedCake
  private host!: HostCut
  private cut = 0
  private state: State = 'aim'
  private touchY: number | null = null
  private activePointer: number | null = null
  private mousePressed = false
  private cutData: PreparedCut | null = null
  private duel: DuelResult | null = null
  private times: Timeline | null = null
  private verdictShown = false
  private revealStart = 0
  private reduced = false
  private raf = 0
  private focusAfterReveal = false
  private pointerKind: 'touch' | 'mouse' = window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'
  private keyboardFocus = false
  private compareStage: PixelStage | null = null
  /** Known cakes still to come (?cake=a,b,c). */
  private queue: number[] = []
  /** Cakes shown since the page loaded (in memory only). */
  private cakesShown = 0

  constructor(el: DemoElements, options: DemoOptions = {}) {
    this.el = el
    this.options = options
    this.layout = options.layout?.() ?? DUEL_TALL
    this.stage = new PixelStage(el.stageHost, {
      width: this.layout.width,
      height: this.layout.height,
      maxHeight: options.maxHeight ? () => (options.maxHeight as (l: DuelLayout) => number)(this.layout) : undefined,
      onFit: (choice) => {
        options.onFit?.(choice)
        this.placeOverlays()
      },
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
    this.stage.overlay = (ctx, choice) => this.drawOverlay(ctx, choice)
    el.newCake.addEventListener('click', () => {
      const hadFocus = document.activeElement === el.newCake
      this.newCake(this.queue.shift())
      if (hadFocus) this.stage.canvas.focus({ preventScroll: true })
    })
    onThemeChange(() => this.draw())
    // Labels are pixel text: draw again once the font is in.
    redrawWhenFontsLoad(() => this.draw())
    window.addEventListener('resize', () => this.syncLayout())
    // The bubble and the panel change size when the font arrives or their text changes, and the
    // scene moves when the page above it does: place them again whenever any of that happens.
    const ro = new ResizeObserver(() => this.placeOverlays())
    for (const node of [el.bubble, el.panel, el.scene]) ro.observe(node)
    this.syncHint()
    this.queue = [...(options.seeds ?? [])]
    this.newCake(options.seed ?? this.queue.shift())
  }

  /** Sizes the stage again (after the page above it has changed, for example when fonts arrive). */
  refit(): void {
    this.stage.fit()
    this.placeOverlays()
  }

  /** The stage's current scale. */
  get stageChoice(): ScaleChoice {
    return this.stage.choice
  }

  /** The layout in use. */
  get currentLayout(): DuelLayout {
    return this.layout
  }

  /** Switches between the wide and the tall layout when the viewport crosses the breakpoint. */
  private syncLayout(): void {
    const next = this.options.layout?.() ?? DUEL_TALL
    if (next === this.layout) {
      this.placeOverlays()
      return
    }
    this.layout = next
    this.prepared = prepareCake(this.cake, next)
    if (this.cutData) this.cutData = prepareCut(this.prepared, this.cut)
    this.stage.resize(next.width, next.height)
    this.writeStageData()
    this.draw()
    this.placeOverlays()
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

  /** Starts a new round with a new (or given) cake, at once. */
  newCake(seed: number = randomSeed()): void {
    cancelAnimationFrame(this.raf)
    // A cake cut but left before its verdict was shown still counts, exactly once.
    if (this.duel && !this.verdictShown) this.options.onVerdict?.(this.duel)
    this.cake = generateCake(seed)
    this.prepared = prepareCake(this.cake, this.layout)
    this.host = hostCut(this.cake)
    this.cut = Math.floor(this.cake.width / 2)
    this.state = 'aim'
    this.cutData = null
    this.duel = null
    this.times = null
    this.verdictShown = false
    this.touchY = null
    this.activePointer = null
    this.mousePressed = false
    const el = this.el
    el.status.textContent = ''
    el.outcome.hidden = true
    el.outcome.removeAttribute('data-pending')
    el.panel.hidden = true
    el.reaction.textContent = ''
    el.explanation.textContent = ''
    el.explanation.hidden = true
    el.detail.replaceChildren()
    el.how.open = false
    el.hint.hidden = false
    // The first cake of a visit always opens with the Host's best line; later ones vary by seed.
    this.cakesShown++
    el.brag.textContent = this.cakesShown === 1 ? HOST_BRAGS[0] : hostBrag(seed)
    el.bubble.hidden = false
    this.compareStage?.destroy()
    this.compareStage = null
    this.stage.canvas.removeAttribute('aria-disabled')
    this.writeStageData()
    this.syncAria()
    this.draw()
    this.placeOverlays()
    this.options.onNewCake?.()
  }

  /** The stage's data attributes: the cake, both cuts once known, and where things are drawn. */
  private writeStageData(): void {
    const host = this.el.stageHost
    const p = this.prepared
    const L = this.layout
    host.dataset.seed = String(this.cake.seed)
    host.dataset.layout = L.name
    host.dataset.stageWidth = String(L.width)
    host.dataset.stageHeight = String(L.height)
    host.dataset.originX = String(p.origin.x)
    host.dataset.originY = String(p.origin.y)
    host.dataset.cakeWidth = String(this.cake.width)
    host.dataset.cakeHeight = String(this.cake.height)
    // Rows the aiming scene covers: from the parked knife's tip to the bottom of the plate.
    host.dataset.aimTop = String(knifeRestY(p))
    host.dataset.aimBottom = String(p.plateAt.y + p.plate.height)
    // The Host's cut is fixed from the start; it is only drawn after the visitor has cut.
    host.dataset.hostCut = String(this.host.cut)
    host.dataset.hostKind = this.host.kind
    host.dataset.hostX = String(L.host.x)
    host.dataset.hostY = String(L.host.y)
    host.dataset.capRestY = String(capRestY(L))
    if (this.state === 'aim') {
      for (const key of ['left', 'right', 'hostLeft', 'hostRight', 'tilt', 'drawnTilt', 'winner', 'phase', 'revealTop', 'revealBottom', 'capY', 'signUp', 'fingerDown', 'compare']) delete host.dataset[key]
    } else if (this.cutData) {
      const rows = revealRows(L, this.cutData)
      host.dataset.revealTop = String(rows.top)
      host.dataset.revealBottom = String(rows.bottom)
    }
  }

  /* ---------- Input ---------- */

  private setCut(value: number): void {
    const w = this.cake.width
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
        this.setCut(this.cake.width)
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
    const w = this.cake.width
    c.setAttribute('aria-valuemin', '0')
    c.setAttribute('aria-valuemax', String(w))
    c.setAttribute('aria-valuenow', String(this.cut))
    c.setAttribute('aria-valuetext', `Column ${this.cut} of ${w}`)
    this.el.stageHost.dataset.cut = String(this.cut)
    this.el.stageHost.dataset.state = this.state
  }

  /* ---------- The cut, the duel and the reveal ---------- */

  private commit(): void {
    if (this.state !== 'aim') return
    this.cutData = prepareCut(this.prepared, this.cut)
    const you = this.cutData.result
    const duel = judgeDuel(you, this.host.result)
    this.duel = duel
    this.state = 'reveal'
    this.reduced = prefersReducedMotion()
    this.times = timeline(duel, this.reduced)
    this.revealStart = performance.now()
    this.stage.canvas.setAttribute('aria-disabled', 'true')
    const el = this.el
    // The instruction and the brag have done their job.
    el.hint.hidden = true
    el.bubble.hidden = true
    // "One more cake" is there at once. The reaction, the explanation and "How it's scored" keep
    // their place but stay invisible until the verdict, so nothing moves when they appear.
    const reaction = reactionLine(you, this.cake.seed)
    el.reaction.textContent = reaction
    el.explanation.textContent = duel.explanation ?? ''
    el.explanation.hidden = !duel.explanation
    el.detail.replaceChildren(...duelDetail(duel).map((t) => Object.assign(document.createElement('p'), { textContent: t })))
    el.panelYou.textContent = panelSplit(duel.you)
    el.panelHost.textContent = panelSplit(duel.host)
    const kind = (r: CutResult): string => (r.exact ? 'exact' : r.almost ? 'almost' : 'split')
    el.panelYou.dataset.kind = kind(duel.you)
    el.panelHost.dataset.kind = kind(duel.host)
    el.panelVerdict.textContent = duel.verdict
    el.panel.dataset.winner = duel.winner ?? 'tie'
    el.outcome.dataset.pending = 'true'
    this.options.onCut?.(duel)
    el.outcome.hidden = false
    const host = el.stageHost
    host.dataset.state = 'reveal'
    host.dataset.left = String(you.left)
    host.dataset.right = String(you.right)
    host.dataset.hostLeft = String(this.host.result.left)
    host.dataset.hostRight = String(this.host.result.right)
    host.dataset.tilt = String(you.tilt)
    host.dataset.winner = duel.winner ?? 'tie'
    this.writeStageData()
    // Screen readers get the whole outcome at once, in one update, when the cut is made.
    el.status.textContent = duelSentence(duel, reaction)
    this.loop()
  }

  private elapsed(): number {
    return this.reduced ? Number.POSITIVE_INFINITY : performance.now() - this.revealStart
  }

  private loop(): void {
    cancelAnimationFrame(this.raf)
    const tick = (): void => {
      if (this.state !== 'reveal' || !this.times) return
      const t = this.elapsed()
      if (!this.verdictShown && t >= this.times.verdict) this.showVerdict()
      this.draw()
      if (t >= this.times.total) {
        this.state = 'done'
        this.el.stageHost.dataset.state = 'done'
        this.draw()
        return
      }
      this.raf = requestAnimationFrame(tick)
    }
    if (this.reduced) tick()
    else this.raf = requestAnimationFrame(tick)
  }

  /** The verdict is known: the sign goes up, the panel and the reaction appear, the tally counts. */
  private showVerdict(): void {
    if (!this.duel || this.verdictShown) return
    this.verdictShown = true
    const el = this.el
    this.stage.canvas.removeAttribute('aria-disabled')
    el.panel.hidden = false
    el.outcome.removeAttribute('data-pending')
    this.mountComparison()
    this.placeOverlays()
    this.options.onVerdict?.(this.duel)
    if (this.focusAfterReveal && document.activeElement === this.stage.canvas) {
      // Never scroll from here: the layout keeps the result next to the stage.
      el.newCake.focus({ preventScroll: true })
    }
    this.options.onShown?.(this.duel)
  }

  /** The small static picture of both cuts behind "How it's scored". */
  private mountComparison(): void {
    this.compareStage?.destroy()
    const p = this.prepared
    const you = this.cut
    const host = this.host.cut
    const box = this.el.compare
    const stage = new PixelStage(box, { width: p.plate.width + 2, height: p.plate.height + 2, mode: { kind: 'fit', maxCssScale: 2 }, className: 'result__compare-canvas' })
    stage.canvas.setAttribute('role', 'img')
    stage.canvas.setAttribute('aria-label', you === host ? `Both cuts at column ${you} of ${this.cake.width}.` : `Your cut at column ${you}, the Host's at column ${host}, of ${this.cake.width}.`)
    const mini: PreparedCake = { ...p, origin: { x: p.origin.x - p.plateAt.x + 1, y: p.origin.y - p.plateAt.y + 1 }, plateAt: { x: 1, y: 1 } }
    const palette = currentPalette()
    drawGrid(stage.ctx, mini.plate, 1, 1, palette)
    drawGrid(stage.ctx, mini.cakeGrid, mini.origin.x, mini.origin.y, palette)
    stage.overlay = (ctx, choice) => drawDuelLines(ctx, mini, you, host, choice.deviceScale, currentPalette())
    stage.present()
    this.compareStage = stage
  }

  /* ---------- Overlays: the bubble and the panel ---------- */

  /**
   * Places the bubble and the result panel from the layout: in the band over the plate (tall), or
   * beside the stage at the Host's head and at the Judge's sign (wide). Whole CSS pixels; the tail
   * points at the anchor (--tail, measured along the side the tail is on).
   */
  private placeOverlays(): void {
    const scene = this.el.scene.getBoundingClientRect()
    const canvas = this.stage.canvas.getBoundingClientRect()
    if (!canvas.width) return
    const k = canvas.width / this.layout.width
    const place = (el: HTMLElement, spot: OverlaySpot): void => {
      if (el.hidden) return
      const ox = canvas.left - scene.left
      const oy = canvas.top - scene.top
      const ax = ox + spot.anchor.x * k
      const ay = oy + spot.anchor.y * k
      // The tail is six stage pixels long (landing.css, --tp); the overlay stands that far off its
      // anchor, so the tail's tip touches what it points at.
      el.style.setProperty('--tp', `${k}px`)
      const tail = 6 * k
      el.dataset.side = spot.side
      el.dataset.mode = spot.box ? 'band' : 'side'
      let left: number
      let top: number
      if (spot.box) {
        const bx = ox + spot.box.x * k
        const by = oy + spot.box.y * k
        const bw = spot.box.width * k
        const bh = spot.box.height * k
        el.style.maxWidth = `${Math.floor(bw)}px`
        // The larger text if it fits the box, otherwise the body size.
        el.dataset.fit = 'large'
        if (el.offsetWidth > bw + 0.5 || el.offsetHeight > bh - (spot.side === 'above' ? tail : 0) + 0.5) el.dataset.fit = 'small'
        const w = el.offsetWidth
        const h = el.offsetHeight
        if (spot.side === 'above') {
          left = Math.max(bx, Math.min(bx + bw - w, ax - w / 2))
          top = Math.max(by, Math.min(by + bh - h, ay - tail - h))
        } else {
          left = spot.side === 'right' ? Math.min(bx + bw - w, Math.max(bx, ax + tail)) : Math.max(bx, Math.min(bx + bw - w, ax - tail - w))
          top = Math.max(by, Math.min(by + bh - h, ay - h / 2))
        }
      } else {
        // Beside the stage the overlay keeps to the column the page leaves it (--duel-side in
        // landing.css), from the stage's edge to the scene's, and wraps inside it.
        const room = spot.side === 'left' ? ax - tail : scene.width - ax - tail
        el.style.maxWidth = `${Math.floor(room)}px`
        const w = el.offsetWidth
        const h = el.offsetHeight
        left = spot.side === 'left' ? ax - tail - w : ax + tail
        top = Math.max(0, ay - h / 2)
      }
      el.style.left = `${Math.round(left)}px`
      el.style.top = `${Math.round(top)}px`
      // Where along its side the tail sits: across the bottom for an overlay above its anchor,
      // down the side otherwise.
      const along = spot.side === 'above' ? Math.max(12, Math.min(el.offsetWidth - 12, ax - Math.round(left))) : Math.max(10, Math.min(el.offsetHeight - 10, ay - Math.round(top)))
      el.style.setProperty('--tail', `${Math.round(along)}px`)
    }
    place(this.el.bubble, this.layout.bubble)
    place(this.el.panel, this.layout.panel)
  }

  /* ---------- Drawing ---------- */

  /** The cast's pose at the moment being drawn. */
  private pose(): CastPose {
    if (this.state === 'aim' || !this.times || !this.duel) return { fingerDown: false, capY: null, signUp: false }
    const t = this.elapsed()
    const tt = this.times
    let capY: number | null = null
    if (tt.capStart !== null && t >= tt.capStart) capY = this.reduced ? capRestY(this.layout) : capDropY(this.layout, t - tt.capStart)
    return { fingerDown: true, capY, signUp: t >= tt.verdict }
  }

  private drawOverlay(ctx: CanvasRenderingContext2D, choice: ScaleChoice): void {
    const palette = currentPalette()
    const p = this.prepared
    if (this.state === 'aim') {
      drawCutLine(ctx, p, this.cut, choice.deviceScale, palette)
      if (this.touchY !== null) drawTouchMarker(ctx, p, this.cut, this.touchY, choice.deviceScale, palette)
      return
    }
    if (!this.times || this.reduced) return
    const t = this.elapsed()
    if (t < this.times.compare) drawDuelLines(ctx, p, this.cut, this.host.cut, choice.deviceScale, palette)
    else if (t < this.times.compare + this.times.knife) drawCutLine(ctx, p, this.cut, choice.deviceScale, palette)
  }

  private draw(): void {
    const ctx = this.stage.ctx
    const palette = currentPalette()
    const layout = this.layout
    const p = this.prepared
    const host = this.el.stageHost
    fillStage(ctx, layout, palette)
    const pose = this.pose()
    host.dataset.fingerDown = String(pose.fingerDown)
    host.dataset.signUp = String(pose.signUp)
    host.dataset.capY = pose.capY === null ? '' : String(pose.capY)

    if (this.state === 'aim' || !this.cutData || !this.times) {
      drawPlate(ctx, p, palette)
      drawGrid(ctx, p.cakeGrid, p.origin.x, p.origin.y, palette)
      // The knife stays parked above the plate, so it never hides a cake pixel.
      drawKnife(ctx, p.origin.x + this.cut, knifeRestY(p), palette)
      drawCast(ctx, layout, pose, palette)
      host.dataset.phase = 'aim'
      this.stage.present()
      return
    }

    const c = this.cutData
    const r = c.result
    const tt = this.times
    const t = this.elapsed()
    const tCut = t - tt.compare
    const tSep = tCut - tt.knife
    const tTravel = tSep - tt.separate
    const tTilt = tTravel - tt.travel
    host.dataset.phase = t < tt.compare ? 'compare' : t < tt.verdict ? 'weigh' : tt.capStart !== null && t < tt.total ? 'cap' : 'verdict'

    // Tilt: one fixed step at a time towards the final step.
    const stepsDone = tTilt <= 0 ? 0 : Math.min(Math.abs(r.tilt), Math.floor(tTilt / TIMING.tiltStep) + 1)
    const tilt = Math.sign(r.tilt) * (this.reduced ? Math.abs(r.tilt) : stepsDone)
    // The plate is there until the pieces leave it; then the scale is.
    const onPlate = tTravel <= 0
    if (onPlate) drawPlate(ctx, p, palette)
    else drawScale(ctx, layout, tilt, palette)
    host.dataset.drawnTilt = String(onPlate ? 0 : tilt)

    if (tSep <= 0) {
      drawGrid(ctx, p.cakeGrid, p.origin.x, p.origin.y, palette)
      if (tCut < 0) {
        // Both cuts on the intact cake, labelled; the lines are drawn on top at device resolution.
        drawCutLabels(ctx, p, this.cut, this.host.cut, currentFont(), palette)
        // What the comparison shows, for checks: one line or two, and their labels.
        host.dataset.compare = this.cut === this.host.cut ? `YOU + HOST:${this.cut}` : `YOU:${this.cut} HOST:${this.host.cut}`
      } else {
        // The knife slashes down through the whole cake along the visitor's cut.
        const from = knifeRestY(p)
        const to = p.plateAt.y + p.plate.height - 2
        drawKnife(ctx, p.origin.x + c.cut, tweenPx(from, to, progress(tCut, 0, tt.knife), easing.in), palette)
      }
      drawCast(ctx, layout, pose, palette)
      this.stage.present()
      return
    }

    // Piece positions: on the plate, separated, travelling, then riding the pans.
    const start = piecesOnPlate(p, c)
    const sep = { left: { x: start.left.x - SEPARATION, y: start.left.y }, right: { x: start.right.x + SEPARATION, y: start.right.y } }
    const level = piecesOnPans(layout, 0, c)
    let at: { left: Point; right: Point }
    if (tTravel <= 0) {
      const s = progress(tSep, 0, tt.separate)
      at = {
        left: { x: tweenPx(start.left.x, sep.left.x, s, easing.out), y: start.left.y },
        right: { x: tweenPx(start.right.x, sep.right.x, s, easing.out), y: start.right.y },
      }
    } else if (tTilt <= 0) {
      const s = progress(tTravel, 0, tt.travel)
      at = {
        left: { x: tweenPx(sep.left.x, level.left.x, s), y: tweenPx(sep.left.y, level.left.y, s) },
        right: { x: tweenPx(sep.right.x, level.right.x, s), y: tweenPx(sep.right.y, level.right.y, s) },
      }
    } else {
      at = piecesOnPans(layout, tilt, c)
    }
    drawPieces(ctx, c, at, palette)
    drawCast(ctx, layout, pose, palette)
    if (tt.capLanded !== null && !this.reduced) drawDust(ctx, layout, t - tt.capLanded, palette)
    this.stage.present()
  }
}
