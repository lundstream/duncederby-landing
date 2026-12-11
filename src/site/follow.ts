/**
 * After the cut on a screen too short for the stage and the result (a phone): the verdict and
 * "One more cake" come into view on their own. Landing page only.
 *
 * - Nothing moves while the visitor aims, nor between the cut and the verdict: everything happens
 *   once the verdict is on screen.
 * - If the result's controls then end below the screen, the poster gives up its painting and keeps
 *   its logo plate for the rest of the visit. The page glides up by exactly the painting's height
 *   and then swaps to the collapsed poster, scrolled back by the same amount in the same frame, so
 *   nothing jumps: the visitor sees one smooth scroll and ends at the top of a shorter page. With
 *   reduced motion the page is put there at once.
 * - If even the collapsed page leaves the controls below the screen (a short phone), it scrolls on
 *   by what is missing. When a new cake starts with the stage or its instruction off screen, the
 *   page scrolls back to them.
 * - If the visitor has scrolled since the cut, the page stays where they put it.
 */

/** Space kept under the lowest control when the page has to scroll to it (CSS px). */
export const FOLLOW_MARGIN = 12

export interface FollowPlan {
  /** Glide (smooth scroll) here first; null: no glide (reduced motion). */
  glideTo: number | null
  /** Collapse the poster: after the glide, or at once without one. */
  collapse: boolean
  /** Where the page ends up, scrolled, on the final (possibly collapsed) layout. */
  end: number
}

/**
 * The way to bring the controls into view. `scroll` is the page's scroll at the verdict, `missing`
 * how far the lowest control ends below the screen (plus the margin; more than 0), `drop` how much
 * higher the result stands once the poster is collapsed (0 when it cannot collapse).
 */
export function planFollow(scroll: number, missing: number, drop: number, reduced: boolean): FollowPlan {
  const target = scroll + missing
  if (drop <= 0) return { glideTo: reduced ? null : target, collapse: false, end: target }
  const end = Math.max(0, target - drop)
  // Glide to where the collapsed page's `end` shows the same picture: `drop` further down.
  return { glideTo: reduced ? null : end + drop, collapse: true, end }
}

/**
 * How far to scroll so the stage's top and its instruction's bottom are both on screen (negative:
 * up), preferring the stage's top when the screen cannot hold both. 0 when they are in view.
 */
export function backToCake(stageTop: number, hintBottom: number, viewport: number): number {
  const top = stageTop - FOLLOW_MARGIN
  const bottom = hintBottom + FOLLOW_MARGIN
  if (stageTop >= 0 && hintBottom <= viewport) return 0
  if (bottom - top > viewport || top < 0) return top
  return bottom - viewport
}

export interface FollowElements {
  /** The poster band (`.poster`); `data-collapsed` hides its painting. */
  poster: HTMLElement
  picture: HTMLElement
  label: HTMLElement
  /** Anything under the poster, to measure how much higher it stands when the poster collapses. */
  below: HTMLElement
  stage: HTMLElement
  hint: HTMLElement
  /** The result's controls and texts that must be on screen after the verdict. */
  controls: () => HTMLElement[]
}

const visible = (el: HTMLElement): boolean => el.checkVisibility({ visibilityProperty: true })
const prefersReduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

/** Smooth scroll to `top`; resolves once the page has stopped moving (or after 1.5 s). */
async function glide(top: number): Promise<void> {
  window.scrollTo({ top, behavior: 'smooth' })
  const start = performance.now()
  let last = window.scrollY
  let still = 0
  while (performance.now() - start < 1500) {
    await frame()
    const y = window.scrollY
    if (Math.abs(y - top) < 1) return
    still = y === last ? still + 1 : 0
    last = y
    // Stopped short (the visitor touched the page, or the page cannot scroll that far).
    if (still >= 6) return
  }
}

export interface Follow {
  /** The cut was made (remember where the page was). */
  cut(): void
  /** The verdict is on screen. */
  shown(): void
  /** A new cake is on the stage. */
  newCake(): void
  readonly collapsed: boolean
}

export function mountFollow(el: FollowElements): Follow {
  let atCut: number | null = null
  let afterResult = false
  let gliding = false

  const collapsible = (): boolean =>
    el.poster.dataset.collapsed !== 'true' && el.label.getBoundingClientRect().top >= el.picture.getBoundingClientRect().bottom - 1

  /** How much higher everything under the poster stands once it is collapsed (measured, not painted). */
  const measureDrop = (): number => {
    const before = el.below.getBoundingClientRect().top
    el.poster.dataset.collapsed = 'true'
    const after = el.below.getBoundingClientRect().top
    delete el.poster.dataset.collapsed
    return Math.max(0, Math.round(before - after))
  }

  const follow = async (): Promise<void> => {
    // Two frames: the verdict is painted, and nothing moves in the same moment as a release.
    await frame()
    await frame()
    if (atCut === null || Math.abs(window.scrollY - atCut) > 4) return
    const boxes = el.controls().filter(visible).map((c) => c.getBoundingClientRect())
    if (boxes.length === 0) return
    const lowest = Math.max(...boxes.map((b) => b.bottom))
    const vh = window.innerHeight
    if (lowest <= vh) return
    const drop = collapsible() ? measureDrop() : 0
    const plan = planFollow(window.scrollY, lowest + FOLLOW_MARGIN - vh, drop, prefersReduced())
    if (plan.glideTo === null) {
      if (plan.collapse) el.poster.dataset.collapsed = 'true'
      window.scrollTo(0, plan.end)
      return
    }
    gliding = true
    try {
      await glide(plan.glideTo)
    } finally {
      gliding = false
    }
    // Swap only where it changes nothing on screen: the painting must be scrolled out of sight.
    if (plan.collapse && window.scrollY >= drop - 1) {
      const y = window.scrollY
      el.poster.dataset.collapsed = 'true'
      window.scrollTo(0, Math.max(0, y - drop))
    }
  }

  return {
    cut() {
      atCut = window.scrollY
    },
    shown() {
      afterResult = true
      void follow()
    },
    newCake() {
      // Only after a result (never on the first load: the page opens where it is).
      if (!afterResult || gliding) return
      afterResult = false
      atCut = null
      const by = backToCake(el.stage.getBoundingClientRect().top, el.hint.getBoundingClientRect().bottom, window.innerHeight)
      if (by === 0) return
      if (prefersReduced()) window.scrollTo(0, window.scrollY + by)
      else window.scrollTo({ top: window.scrollY + by, behavior: 'smooth' })
    },
    get collapsed() {
      return el.poster.dataset.collapsed === 'true'
    },
  }
}
