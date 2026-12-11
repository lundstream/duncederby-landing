import { describe, expect, it } from 'vitest'
import { FOLLOW_MARGIN, backToCake, planFollow } from './follow.ts'

describe('after the cut: bringing the result into view', () => {
  it('collapses the poster behind one glide: the glide ends where the collapsed page shows the same picture', () => {
    // A 360 x 800 phone: the controls end 101 px below the screen, the painting is 152 px tall.
    const p = planFollow(0, 101, 152, false)
    expect(p).toEqual({ glideTo: 152, collapse: true, end: 0 })
    // The glide goes exactly `drop` further than the end, so the swap moves nothing on screen.
    expect((p.glideTo ?? 0) - p.end).toBe(152)
  })

  it('scrolls on by what the collapse does not cover (a short phone)', () => {
    expect(planFollow(0, 300, 152, false)).toEqual({ glideTo: 300, collapse: true, end: 148 })
  })

  it('jumps instead of gliding with reduced motion', () => {
    expect(planFollow(0, 101, 152, true)).toEqual({ glideTo: null, collapse: true, end: 0 })
    expect(planFollow(40, 30, 0, true)).toEqual({ glideTo: null, collapse: false, end: 70 })
  })

  it('only scrolls when the poster cannot collapse (already collapsed, or the wide poster)', () => {
    expect(planFollow(0, 50, 0, false)).toEqual({ glideTo: 50, collapse: false, end: 50 })
  })

  it('starts from where the page is, never above the top', () => {
    expect(planFollow(200, 20, 152, false)).toEqual({ glideTo: 220, collapse: true, end: 68 })
    expect(planFollow(10, 20, 152, false).end).toBe(0)
  })
})

describe('a new cake: back to the stage', () => {
  it('stays put when the stage and the instruction are on screen', () => {
    expect(backToCake(174, 622, 800)).toBe(0)
  })

  it('scrolls down to the instruction, up to the stage, and prefers the stage when both do not fit', () => {
    expect(backToCake(300, 830, 800)).toBe(830 + FOLLOW_MARGIN - 800)
    expect(backToCake(-120, 400, 800)).toBe(-120 - FOLLOW_MARGIN)
    expect(backToCake(-50, 1000, 600)).toBe(-50 - FOLLOW_MARGIN)
  })
})
