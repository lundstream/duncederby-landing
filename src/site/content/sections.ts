/**
 * The data-driven sections of the landing page, by marker name: `<!-- landing:modes -->` in
 * index.html is replaced with SECTIONS.modes() at build time (src/site/vite/landing-content.ts).
 */
import { GAMES } from './games.ts'
import { MODES } from './modes.ts'
import { renderGames, renderModes } from './render.ts'

export const SECTIONS: Readonly<Record<string, () => string>> = {
  modes: () => renderModes(MODES),
  games: () => renderGames(GAMES),
}
