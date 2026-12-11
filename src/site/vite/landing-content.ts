/**
 * Vite plugin for the landing page (not part of the graphic profile): replaces
 * `<!-- landing:<name> -->` markers in HTML with the sections rendered from src/site/content/, so
 * the mode cards and the game list are plain HTML in the built page. An unknown marker or invalid
 * data (for example a bad mode destination) stops the build. In dev the content is reloaded on
 * every request and an edit to it reloads the page.
 */
import type { Plugin } from 'vite'
import { SECTIONS as BUILT } from '../content/sections.ts'

const MARKER = /<!--\s*landing:([a-z-]+)\s*-->/g
const CONTENT_DIR = '/src/site/content/'

export function landingContentPlugin(): Plugin {
  return {
    name: 'duncederby-landing-content',

    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        if (!html.includes('landing:')) return html
        const sections = ctx.server
          ? ((await ctx.server.ssrLoadModule(`${CONTENT_DIR}sections.ts`)) as { SECTIONS: typeof BUILT }).SECTIONS
          : BUILT
        return html.replace(MARKER, (_, name: string) => {
          const render = sections[name]
          if (!render) throw new Error(`Unknown landing section marker "${name}" (known: ${Object.keys(sections).join(', ')})`)
          return render()
        })
      },
    },

    handleHotUpdate({ file, server }) {
      if (file.replace(/\\/g, '/').includes(CONTENT_DIR)) {
        server.ws.send({ type: 'full-reload' })
        return []
      }
      return undefined
    },
  }
}
