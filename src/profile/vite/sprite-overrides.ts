/**
 * Build-time loading of replacement PNGs from assets/sprites/. Node only.
 *
 * Every PNG must be named after a manifest id, have the placeholder's exact size and use only the
 * source palette (or full transparency). Anything else throws a SpriteOverrideError that names the
 * file and the problem, which stops the build (and shows the error overlay in dev).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { SOURCE_PALETTE } from '../defaults.ts'
import { PALETTES } from '../palettes.ts'
import type { PixelGrid } from '../sprites/grid.ts'
import { SPRITE_IDS, spriteEntry, type SpriteOverrides } from '../sprites/manifest.ts'
import { SpriteOverrideError, gridFromSourcePng, spriteIdFromFileName } from '../sprites/png-override.ts'

const require = createRequire(import.meta.url)
const { PNG } = require('pngjs') as typeof import('pngjs')

export const OVERRIDE_DIR = 'assets/sprites'

export interface LoadedOverrides {
  grids: SpriteOverrides
  files: string[]
}

export function loadSpriteOverrides(root: string): LoadedOverrides {
  const dir = join(root, OVERRIDE_DIR)
  if (!existsSync(dir)) return { grids: {}, files: [] }
  const grids: Record<string, PixelGrid> = {}
  const files: string[] = []
  for (const name of readdirSync(dir).sort()) {
    if (!name.toLowerCase().endsWith('.png')) continue
    const rel = `${OVERRIDE_DIR}/${name}`
    const path = join(dir, name)
    files.push(path)
    const id = spriteIdFromFileName(rel, SPRITE_IDS)
    let decoded: { width: number; height: number; data: Uint8Array }
    try {
      decoded = PNG.sync.read(readFileSync(path))
    } catch (e) {
      throw new SpriteOverrideError(`${rel} is not a readable PNG: ${(e as Error).message}`)
    }
    const placeholder = spriteEntry(id).placeholder
    grids[id] = gridFromSourcePng(rel, decoded, placeholder, PALETTES[SOURCE_PALETTE])
  }
  return { grids, files }
}

/** JavaScript module source that exports the override grids for the browser. */
export function overridesModuleSource(grids: SpriteOverrides): string {
  const entries = Object.entries(grids).map(
    ([id, g]) => `  ${JSON.stringify(id)}: { width: ${g.width}, height: ${g.height}, data: d(${JSON.stringify(Buffer.from(g.data).toString('base64'))}) },`,
  )
  return [
    '// Generated from assets/sprites/*.png at build time. Validated against the source palette.',
    'const d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))',
    `export default {\n${entries.join('\n')}\n}`,
    '',
  ].join('\n')
}
