/**
 * "Host loses": the identity moment of the game, on the host stage (320 x 180).
 *
 * The scene freezes on the host's losing pose, the dunce cap drops onto the host's head, then the
 * ROTTED stamp lands. The score stays readable the whole time. Motion follows the profile: the
 * cap only moves (whole-pixel positions), the stamp lands in two whole-number frames (3x, then
 * 2x) with a one-pixel jolt, nothing rotates or fades. Under reduced motion the end state is
 * shown directly.
 *
 * This is a visual specimen; there is no match logic here.
 */
import type { FontDef } from '../fonts.ts'
import { easing, progress, tweenPx } from '../motion.ts'
import type { Palette } from '../palettes.ts'
import { resolveColor } from '../palettes.ts'
import { CAP32_BRIM } from '../sprites/art/dunce-cap.ts'
import { HOST_CAP_ANCHOR } from '../sprites/art/host.ts'
import { drawGrid, drawSprite, sprite } from '../sprites/bank.ts'
import { avatarParts, composeAvatar } from '../sprites/viewer-avatar.ts'
import { drawScore, drawTextBlock } from '../stage-ui.ts'

export const HOST_LOSES_SIZE = { width: 320, height: 180 } as const

/** Timeline in ms. */
export const HOST_LOSES_TIMING = {
  freeze: 450,
  drop: 520,
  bounceUp: 70,
  bounceDown: 90,
  beforeStamp: 380,
  stampBig: 90,
  jolt: 60,
} as const

const T = HOST_LOSES_TIMING
const LANDED = T.freeze + T.drop
const STAMP_AT = LANDED + T.bounceUp + T.bounceDown + T.beforeStamp
export const HOST_LOSES_DURATION = STAMP_AT + T.stampBig + T.jolt * 2

const SCALE = 2 // host, cap, viewers and stamp are drawn at 2x
const FLOOR_Y = 166
const HOST_X = 160 - 16 * SCALE
const HOST_Y = FLOOR_Y - 32 * SCALE
const CAP_X = HOST_X + (HOST_CAP_ANCHOR.x - CAP32_BRIM.x) * SCALE
const CAP_REST_Y = HOST_Y + (HOST_CAP_ANCHOR.y - CAP32_BRIM.y) * SCALE
const CAP_START_Y = -32 * SCALE - 4

export interface HostLosesFrame {
  capY: number | null
  /** 0: no stamp, 3: landing frame, 2: resting. */
  stampScale: 0 | 2 | 3
  /** Horizontal one-pixel jolt of the host when the stamp hits. */
  jolt: number
}

export function hostLosesFrame(elapsed: number, reduced: boolean): HostLosesFrame {
  if (reduced || elapsed >= HOST_LOSES_DURATION) return { capY: CAP_REST_Y, stampScale: 2, jolt: 0 }
  let capY: number | null = null
  if (elapsed >= T.freeze) {
    if (elapsed < LANDED) capY = tweenPx(CAP_START_Y, CAP_REST_Y, progress(elapsed, T.freeze, T.drop), easing.in)
    else if (elapsed < LANDED + T.bounceUp) capY = tweenPx(CAP_REST_Y, CAP_REST_Y - 3, progress(elapsed, LANDED, T.bounceUp), easing.out)
    else if (elapsed < LANDED + T.bounceUp + T.bounceDown)
      capY = tweenPx(CAP_REST_Y - 3, CAP_REST_Y, progress(elapsed, LANDED + T.bounceUp, T.bounceDown), easing.in)
    else capY = CAP_REST_Y
  }
  let stampScale: 0 | 2 | 3 = 0
  let jolt = 0
  if (elapsed >= STAMP_AT) {
    stampScale = elapsed < STAMP_AT + T.stampBig ? 3 : 2
    const j = elapsed - STAMP_AT - T.stampBig
    if (j >= 0 && j < T.jolt) jolt = 1
    else if (j >= T.jolt && j < T.jolt * 2) jolt = -1
  }
  return { capY, stampScale, jolt }
}

export function drawHostLoses(ctx: CanvasRenderingContext2D, frame: HostLosesFrame, palette: Palette, font: FontDef): void {
  const { width, height } = HOST_LOSES_SIZE
  ctx.fillStyle = resolveColor(palette, 'stage')
  ctx.fillRect(0, 0, width, height)
  // Floor.
  ctx.fillStyle = resolveColor(palette, 'bg')
  ctx.fillRect(0, FLOOR_Y, width, height - FLOOR_Y)
  ctx.fillStyle = resolveColor(palette, 'outline')
  ctx.fillRect(0, FLOOR_Y, width, 1)

  // The chat: three viewers on each side.
  const xs = [12, 48, 84, 204, 240, 276]
  xs.forEach((x, i) => drawGrid(ctx, composeAvatar(avatarParts(`chat-${i + 3}`), sprite), x, FLOOR_Y - 16 * SCALE, palette, SCALE))

  drawSprite(ctx, 'host-avatar-lose', HOST_X + frame.jolt, HOST_Y, palette, SCALE)
  if (frame.capY !== null) drawSprite(ctx, 'dunce-cap-32', CAP_X + frame.jolt, frame.capY, palette, SCALE)

  if (frame.stampScale > 0) {
    const s = sprite('stamp-rotted')
    const k = frame.stampScale
    const cx = 160
    // On the body, below the dazed face, so the face stays part of the joke.
    const cy = HOST_Y + 54
    drawSprite(ctx, 'stamp-rotted', cx - Math.floor((s.width * k) / 2), cy - Math.floor((s.height * k) / 2), palette, k)
  }

  drawScore(ctx, 1, 3, width / 2, 4, font, palette)
  drawTextBlock(ctx, [{ text: 'Chat wins the match.', color: 'text-muted' }], width / 2, 22, font, palette)
}
