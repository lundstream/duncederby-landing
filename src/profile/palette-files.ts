/**
 * Palette files for drawing tools, generated from palettes.ts:
 * - `.hex` (Lospec / Aseprite): one rrggbb per line, in role order.
 * - `.gpl` (GIMP, Aseprite, Krita): named swatches, one per role.
 * The committed copies in assets/palettes/ are checked against these by a unit test.
 */
import { hexToRgb } from './color.ts'
import { ROLES, type Palette } from './palettes.ts'

export function paletteHexFile(p: Palette): string {
  return `${ROLES.map((r) => p.colors[r].slice(1)).join('\n')}\n`
}

export function paletteGplFile(p: Palette): string {
  const lines = ['GIMP Palette', `Name: Dunce Derby ${p.name}`, 'Columns: 4', '#']
  for (const r of ROLES) {
    const [red, green, blue] = hexToRgb(p.colors[r])
    lines.push(`${String(red).padStart(3)} ${String(green).padStart(3)} ${String(blue).padStart(3)}\t${r}`)
  }
  return `${lines.join('\n')}\n`
}
