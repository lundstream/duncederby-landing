/**
 * Rewrites the sprite table in docs/graphic-profile.md from the manifest.
 *   node --experimental-strip-types scripts/write-sprite-table.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { withSpriteTable } from '../src/profile/sprites/sprite-table.ts'

const file = new URL('../docs/graphic-profile.md', import.meta.url)
const doc = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
writeFileSync(file, withSpriteTable(doc))
console.log('updated the sprite table in docs/graphic-profile.md')
