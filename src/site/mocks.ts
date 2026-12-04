/**
 * Static specimens for the style guide and the capture view: one finished Half Baked round seen
 * from the host stage ("Host cut 81/19") and from a viewer's phone ("You cut 49/51. Host cut
 * 81/19."). They carry a neutral "Host vs Chat" label instead of a score, because the match format
 * is not decided. The cake is the first seed, from a fixed start, that allows both cuts exactly,
 * so the specimens are identical on every load.
 */
import { generateCake } from '../half-baked/cake.ts'
import {
  HOST_LAYOUT,
  PHONE_LAYOUT,
  drawSettledReveal,
  fillStage,
  findCutWithLeftPercent,
  prepareCake,
  prepareCut,
  type PreparedCut,
} from '../half-baked/scene.ts'
import type { FontDef } from '../profile/fonts.ts'
import type { Palette } from '../profile/palettes.ts'
import { drawLabel, drawTextBlock } from '../profile/stage-ui.ts'

export interface RevealMock {
  seed: number
  host: PreparedCut
  viewer: PreparedCut
}

let cached: RevealMock | null = null

export function revealMock(): RevealMock {
  if (cached) return cached
  for (let seed = 2024; seed < 2024 + 500; seed++) {
    const cake = generateCake(seed)
    const onHost = prepareCake(cake, HOST_LAYOUT)
    const onPhone = prepareCake(cake, PHONE_LAYOUT)
    const hostCut = findCutWithLeftPercent(onHost, 81)
    const viewerCut = findCutWithLeftPercent(onPhone, 49)
    if (hostCut === null || viewerCut === null) continue
    cached = { seed, host: prepareCut(onHost, hostCut), viewer: prepareCut(onPhone, viewerCut) }
    return cached
  }
  throw new Error('No seed allows both an 81/19 and a 49/51 cut')
}

/** Host stage, 320 x 180: the reveal as the stream sees it. */
export function drawHostRevealMock(ctx: CanvasRenderingContext2D, palette: Palette, font: FontDef): void {
  const m = revealMock()
  fillStage(ctx, HOST_LAYOUT, palette)
  drawSettledReveal(ctx, HOST_LAYOUT, m.host, palette)
  drawLabel(ctx, 'Host vs Chat', HOST_LAYOUT.width / 2, 4, font, palette, 'secondary', 'on-secondary')
  const r = m.host.result
  drawTextBlock(ctx, [{ text: `Host cut ${r.leftPct}/${r.rightPct}`, scale: 2 }], HOST_LAYOUT.width / 2, 22, font, palette)
}

/** Phone stage, 180 x 320: the same moment from a viewer's side. */
export function drawPhoneRevealMock(ctx: CanvasRenderingContext2D, palette: Palette, font: FontDef): void {
  const m = revealMock()
  fillStage(ctx, PHONE_LAYOUT, palette)
  drawSettledReveal(ctx, PHONE_LAYOUT, m.viewer, palette)
  const you = m.viewer.result
  const host = m.host.result
  drawTextBlock(
    ctx,
    [
      { text: `You cut ${you.leftPct}/${you.rightPct}.`, scale: 1 },
      { text: `Host cut ${host.leftPct}/${host.rightPct}.`, color: 'text-muted' },
    ],
    PHONE_LAYOUT.width / 2,
    8,
    font,
    palette,
  )
  drawLabel(ctx, 'Host vs Chat', PHONE_LAYOUT.width / 2, 60, font, palette, 'secondary', 'on-secondary')
}
