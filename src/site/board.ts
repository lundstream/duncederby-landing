/**
 * The used chalkboard on the landing page (not part of the graphic profile): doodles in the side
 * margins down the whole page, a few marks in the gaps between sections, the chalk ledge along the
 * bottom, and the visit's tally next to the cake. All of it is decoration hidden from assistive
 * technology, except the tally, which has its own text.
 *
 * Everything is a pixel stage at a whole-number scale. The margins are as wide as the space beside
 * the content; wider screens get a larger scale and more doodles per slot. Nothing here moves on its
 * own: the margins are redrawn only when the window or the page changes size, and a page that grows
 * keeps every doodle above where it was (chalk.ts). The only motion is a new tally stroke being
 * drawn, once per cake, and that simply appears under reduced motion.
 */
import { prefersReducedMotion } from '../profile/motion.ts'
import { PixelStage } from '../profile/pixel-stage.ts'
import { drawText, measureText, redrawWhenFontsLoad } from '../profile/pixel-text.ts'
import { resolveColor, type ColorName } from '../profile/palettes.ts'
import { drawGrid } from '../profile/sprites/bank.ts'
import type { PixelGrid } from '../profile/sprites/grid.ts'
import { currentFont, currentPalette } from '../profile/theme.ts'
import { LEDGE_HEIGHT, gapGrid, ledgeGrid, marginGrid } from './chalk.ts'
import { STROKES_WIDTH, TALLY_STROKES_MAX, Tally, showsFigures, tallyStrokes, tallyText } from './tally.ts'
import type { Winner } from '../half-baked/duel.ts'

/** A pixel stage at a fixed whole-number scale showing one grid, hidden from assistive technology. */
class GridView {
  private stage: PixelStage | null = null

  constructor(private readonly host: HTMLElement) {}

  show(grid: PixelGrid, cssScale: number): void {
    if (!this.stage || this.stage.choice.cssScale !== cssScale) {
      this.stage?.destroy()
      this.stage = new PixelStage(this.host, { width: grid.width, height: grid.height, mode: { kind: 'fixed', cssScale }, className: 'board__canvas' })
      this.stage.canvas.setAttribute('aria-hidden', 'true')
    } else {
      this.stage.resize(grid.width, grid.height)
    }
    const ctx = this.stage.ctx
    ctx.clearRect(0, 0, grid.width, grid.height)
    drawGrid(ctx, grid, 0, 0, currentPalette())
    this.stage.present()
  }

  clear(): void {
    this.stage?.destroy()
    this.stage = null
  }
}

/** CSS px per virtual pixel for the margins: larger doodles on wider margins. */
export function marginScale(marginCss: number): number {
  return marginCss >= 300 ? 4 : marginCss >= 160 ? 3 : 2
}

/**
 * Mounts the margins, the gaps and the ledge, and keeps them sized. `content` is the element whose
 * width the page's content uses (the margins are what is left beside it).
 */
export function mountBoard(content: HTMLElement): void {
  const board = document.createElement('div')
  board.className = 'board'
  board.setAttribute('aria-hidden', 'true')
  const left = Object.assign(document.createElement('div'), { className: 'board__side board__side--left' })
  const right = Object.assign(document.createElement('div'), { className: 'board__side board__side--right' })
  board.append(left, right)
  document.body.prepend(board)
  const views = { left: new GridView(left), right: new GridView(right) }
  const gaps = [...document.querySelectorAll<HTMLElement>('[data-chalk-gap]')].map((el) => ({ el, view: new GridView(el) }))
  const ledgeEl = document.querySelector<HTMLElement>('[data-chalk-ledge]')
  const ledge = ledgeEl ? new GridView(ledgeEl) : null

  const footer = document.querySelector<HTMLElement>('.site-footer')
  let last = ''
  const draw = (): void => {
    const vw = document.documentElement.clientWidth
    const box = content.getBoundingClientRect()
    // The page ends at the footer's bottom. (The board itself must not count: an absolutely
    // placed box adds to the scroll height, and the board would keep growing its own page.)
    const page = Math.floor((footer ?? document.body).getBoundingClientRect().bottom + window.scrollY)
    const marginCss = Math.floor(Math.min(box.left, vw - box.right)) - 4
    const key = `${vw}|${page}|${marginCss}`
    if (key === last) return
    last = key
    board.style.height = `${page}px`
    if (marginCss >= 30) {
      const k = marginScale(marginCss)
      const w = Math.floor(marginCss / k)
      const h = Math.floor(page / k)
      left.style.width = right.style.width = `${w * k}px`
      views.left.show(marginGrid('left', w, h), k)
      views.right.show(marginGrid('right', w, h), k)
    } else {
      views.left.clear()
      views.right.clear()
    }
    // The gaps: two marks on a phone, more on wider content.
    for (const [i, g] of gaps.entries()) {
      const k = vw < 1100 ? 2 : 3
      const width = Math.floor(g.el.clientWidth / k)
      const count = vw < 720 ? 2 : vw < 1100 ? 3 : 4
      if (width > 40) g.view.show(gapGrid(i + 1, width, Math.floor(g.el.clientHeight / k), count), k)
    }
    if (ledge && ledgeEl) {
      const k = vw < 720 ? 2 : 3
      ledge.show(ledgeGrid(Math.floor(ledgeEl.clientWidth / k)), k)
      ledgeEl.style.height = `${LEDGE_HEIGHT * k}px`
    }
  }
  let timer = 0
  const later = (): void => {
    window.clearTimeout(timer)
    timer = window.setTimeout(draw, 120)
  }
  new ResizeObserver(later).observe(document.body)
  window.addEventListener('resize', later)
  draw()
}

/* ---------- The tally ---------- */

const ROW_H = 14

/**
 * The visit's tally, drawn in chalk: YOU in chalk white, HOST in the Host's yellow chalk, each with
 * its strokes. A new stroke is drawn row by row (the fifth one across, left to right); under
 * reduced motion it simply appears. The element carries the tally as text for assistive technology.
 */
export class TallyView {
  private readonly tally = new Tally()
  private readonly stage: PixelStage
  private fresh: { side: 'you' | 'host'; start: number } | null = null
  private raf = 0

  constructor(private readonly el: HTMLElement) {
    el.setAttribute('role', 'img')
    this.stage = new PixelStage(el, { width: 80, height: ROW_H * 2, mode: { kind: 'fixed', cssScale: 2 }, className: 'tally__canvas' })
    this.stage.canvas.setAttribute('aria-hidden', 'true')
    this.label()
    redrawWhenFontsLoad(() => this.draw())
    this.draw()
  }

  /**
   * A cut was made. The tally appears with the result controls from the first win or loss on:
   * from the moment a decisive cut is made it takes its place (invisible while the result is still
   * pending), so nothing moves when it shows. A dead heat with nothing on it leaves it out.
   */
  reserve(winner: Winner): void {
    if (winner !== null) this.el.hidden = false
  }

  /** One cake has been played: a stroke for the winner, none for a dead heat. */
  record(winner: Winner): void {
    const side = this.tally.record(winner)
    this.label()
    if (!side) return
    this.el.hidden = false
    this.fresh = prefersReducedMotion() ? null : { side, start: performance.now() }
    cancelAnimationFrame(this.raf)
    const tick = (): void => {
      this.draw()
      if (this.fresh && performance.now() - this.fresh.start < STROKE_MS) this.raf = requestAnimationFrame(tick)
      else {
        this.fresh = null
        this.draw()
      }
    }
    tick()
  }

  get score(): { you: number; host: number } {
    return this.tally.score
  }

  private label(): void {
    const s = this.tally.score
    this.el.setAttribute('aria-label', `Tally for this visit: ${tallyText(s)}`)
    this.el.dataset.you = String(s.you)
    this.el.dataset.host = String(s.host)
  }

  private draw(): void {
    const font = currentFont()
    const head = Math.max(measureText('YOU', font), measureText('HOST', font)) + 6
    const width = head + Math.max(STROKES_WIDTH, measureText('00', font) + 2)
    if (this.stage.width !== width) this.stage.resize(width, ROW_H * 2)
    const ctx = this.stage.ctx
    const palette = currentPalette()
    ctx.clearRect(0, 0, this.stage.width, this.stage.height)
    const s = this.tally.score
    const figures = showsFigures(s)
    const rows: Array<{ side: 'you' | 'host'; name: string; n: number; color: ColorName }> = [
      { side: 'you', name: 'YOU', n: s.you, color: 'text' },
      { side: 'host', name: 'HOST', n: s.host, color: 'primary' },
    ]
    rows.forEach((r, i) => {
      const top = i * ROW_H
      const baseline = top + font.capHeight + 1
      drawText(ctx, r.name, 0, baseline, font, palette, { color: r.color })
      if (figures) {
        drawText(ctx, String(r.n), head, baseline, font, palette, { color: r.color })
        return
      }
      const strokes = tallyStrokes(r.n)
      const growing = this.fresh && this.fresh.side === r.side ? Math.min(1, (performance.now() - this.fresh.start) / STROKE_MS) : 1
      ctx.fillStyle = resolveColor(palette, r.color)
      strokes.forEach((seg, k) => {
        const last = k === strokes.length - 1
        chalkLine(ctx, head + seg[0], top + 1 + seg[1], head + seg[2], top + 1 + seg[3], last ? growing : 1)
      })
    })
    this.stage.present()
    this.el.dataset.strokes = figures ? 'figures' : 'strokes'
    this.el.dataset.max = String(TALLY_STROKES_MAX)
  }
}

/** How long a new stroke takes to be drawn. */
const STROKE_MS = 260

/** A 1 px chalk line from (x0, y0) to (x1, y1), drawn up to `part` (0..1) of its pixels. */
function chalkLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, part: number): void {
  const pts: Array<[number, number]> = []
  let x = x0
  let y = y0
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    pts.push([x, y])
    if (x === x1 && y === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
  const n = Math.max(part > 0 ? 1 : 0, Math.round(pts.length * part))
  for (let i = 0; i < n; i++) ctx.fillRect((pts[i] as [number, number])[0], (pts[i] as [number, number])[1], 1, 1)
}
