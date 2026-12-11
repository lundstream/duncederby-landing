/**
 * The asset manifest: every sprite the game draws goes through this list.
 *
 * Each entry has a code-drawn placeholder. If `assets/sprites/<id>.png` exists, the build
 * validates it against the source palette and uses it instead (see docs/graphic-profile.md,
 * "Replacing a placeholder with a hand-made PNG"). Either way the sprite becomes a grid of
 * palette roles and is drawn in whichever palette is active.
 */
import { brainCell, brainCellCracked } from './art/brain-cell.ts'
import { host48, judge48 } from './art/cast.ts'
import { hostCap, hostFingerDown, judgeSignUp } from './art/cast-poses.ts'
import { dunceCap16, dunceCap32 } from './art/dunce-cap.ts'
import { hostAvatar, hostAvatarLose } from './art/host.ts'
import { knife } from './art/knife.ts'
import { MAX_TILT_STEP, SCALE_BEAMS, beamSpriteId, scaleBase, scalePan } from './art/scale.ts'
import { stampRotted } from './art/stamp.ts'
import { VIEWER_FACES, VIEWER_HATS, VIEWER_HEADS } from './art/viewer-parts.ts'
import { wordmark } from './art/wordmark.ts'
import type { PixelGrid } from './grid.ts'

export interface SpriteEntry {
  /** Stable id. The replacement PNG is `assets/sprites/<id>.png`. */
  id: string
  description: string
  /** The code-drawn placeholder. Its size is the size a replacement PNG must have. */
  placeholder: PixelGrid
  /**
   * 'imported': the placeholder was imported from finished palette art (see import-art.ts).
   * 'derived': a pose patched onto imported art (see art/cast-poses.ts).
   */
  origin?: 'code' | 'imported' | 'derived'
}

const entries: SpriteEntry[] = [
  { id: 'logo-wordmark', description: 'The DUNCE DERBY wordmark with the cap', placeholder: wordmark },
  { id: 'dunce-cap-16', description: 'Dunce cap, small: favicon, loser icon', placeholder: dunceCap16 },
  { id: 'dunce-cap-32', description: 'Dunce cap, large: lands on the host', placeholder: dunceCap32 },
  { id: 'host-avatar', description: 'The host', placeholder: hostAvatar },
  { id: 'host-avatar-lose', description: 'The host in the losing pose (same silhouette)', placeholder: hostAvatarLose },
  { id: 'host-48', description: 'The Host, full figure, pointing (imported Chalkboard art)', placeholder: host48, origin: 'imported' },
  { id: 'judge-48', description: 'The Judge, full figure (imported Chalkboard art)', placeholder: judge48, origin: 'imported' },
  { id: 'host-48-finger-down', description: 'The Host with his pointing finger one pixel lower: his own cut is revealed', placeholder: hostFingerDown, origin: 'derived' },
  { id: 'judge-48-sign-up', description: 'The Judge lifting his blank sign beside his face: the verdict', placeholder: judgeSignUp, origin: 'derived' },
  { id: 'host-cap', description: 'The cap as the Host wears it, drawn over host-48 at HOST_CAP_AT (only after he loses)', placeholder: hostCap },
  { id: 'brain-cell', description: 'Brain cell, whole', placeholder: brainCell },
  { id: 'brain-cell-cracked', description: 'Brain cell, cracked', placeholder: brainCellCracked },
  ...VIEWER_HEADS.map((g, i) => ({ id: `viewer-head-${i + 1}`, description: `Viewer head shape ${i + 1} (fill p = head color)`, placeholder: g })),
  ...VIEWER_FACES.map((g, i) => ({ id: `viewer-face-${i + 1}`, description: `Viewer face ${i + 1}`, placeholder: g })),
  ...VIEWER_HATS.map((g, i) => ({ id: `viewer-hat-${i + 1}`, description: `Viewer hat or hair ${i + 1} (fill b = hat color)`, placeholder: g })),
  { id: 'stamp-rotted', description: 'ROTTED stamp for stages', placeholder: stampRotted },
  { id: 'knife', description: 'Cut marker; blade seam on the cut', placeholder: knife },
  { id: 'scale-base', description: 'Scale post and foot', placeholder: scaleBase },
  ...SCALE_BEAMS.map((g, i) => {
    const step = i - MAX_TILT_STEP
    return { id: beamSpriteId(step), description: `Scale beam, tilt step ${step}`, placeholder: g }
  }),
  { id: 'scale-pan', description: 'Scale pan on its stem', placeholder: scalePan },
]

export const SPRITES: readonly SpriteEntry[] = entries
export const SPRITE_IDS: readonly string[] = entries.map((e) => e.id)

const byId = new Map(entries.map((e) => [e.id, e]))

export function spriteEntry(id: string): SpriteEntry {
  const e = byId.get(id)
  if (!e) throw new Error(`No sprite "${id}" in the manifest`)
  return e
}

export function spriteFileName(id: string): string {
  return `${id}.png`
}

/** Grids that replace placeholders, keyed by sprite id (from validated PNGs). */
export type SpriteOverrides = Readonly<Record<string, PixelGrid>>

/** The grid to draw for an id: the validated PNG if there is one, otherwise the placeholder. */
export function resolveSprite(id: string, overrides: SpriteOverrides = {}): PixelGrid {
  return overrides[id] ?? spriteEntry(id).placeholder
}
