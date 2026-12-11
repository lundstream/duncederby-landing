import { describe, expect, it } from 'vitest'
import { MODES_FIXTURE } from './fixtures.ts'
import { GAMES, GAME_STATUS_LABELS, type GameEntry } from './games.ts'
import { MODES } from './modes.ts'
import { DEMO_ANCHOR, escapeHtml, modeDestination, renderGames, renderModes } from './render.ts'

/** The cards of rendered HTML, each as its own string. */
const cards = (html: string): string[] => [...html.matchAll(/<li class="mode panel"[\s\S]*?<\/li>/g)].map((m) => m[0])

describe('mode cards', () => {
  it('ships Solo, Party and Stream, all "Coming", with no link or button', () => {
    const html = renderModes(MODES)
    const list = cards(html)
    expect(MODES.map((m) => m.name)).toEqual(['Solo', 'Party', 'Stream'])
    expect(list).toHaveLength(3)
    for (const c of list) {
      expect(c).toContain('<span class="tag">Coming</span>')
      expect(c).not.toMatch(/<a\b|<button\b|href=/)
    }
  })

  it('ships the brief copy', () => {
    expect(MODES.map((m) => m.text)).toEqual([
      'A free daily challenge. Just you and the Judge. No account.',
      'Three to eight friends, one TV, everyone on their phone. Settle it on the big screen.',
      "You against your own chat. They see your answer when everyone's locked theirs.",
    ])
  })

  it('turns a configured destination into a real link and leaves the others "Coming"', () => {
    const [solo, party, stream] = cards(renderModes(MODES_FIXTURE))
    expect(party).toContain('<a class="btn mode__link" href="/party/">Play Party</a>')
    expect(party).not.toContain('Coming')
    for (const c of [solo, stream]) {
      expect(c).toContain('Coming')
      expect(c).not.toMatch(/<a\b|<button\b|href=/)
    }
  })

  it('never renders an empty link', () => {
    expect(renderModes(MODES_FIXTURE)).not.toMatch(/href=""|<a[^>]*><\/a>/)
  })

  it('accepts site paths and https URLs, and rejects anything else', () => {
    const m = (destination: string | null) => ({ id: 'x', name: 'X', text: 't', destination })
    expect(modeDestination(m('/party/'))).toBe('/party/')
    expect(modeDestination(m('https://duncederby.com/party/'))).toBe('https://duncederby.com/party/')
    expect(modeDestination(m(null))).toBeNull()
    expect(modeDestination(m(''))).toBeNull()
    for (const bad of ['javascript:alert(1)', '//elsewhere.example/', 'http://duncederby.com/', 'party/']) {
      expect(() => modeDestination(m(bad))).toThrowError(/Mode "X": destination must be/)
    }
  })

  it('escapes text and rejects duplicate ids', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;')
    const twice = [MODES[0]!, MODES[0]!]
    expect(() => renderModes(twice)).toThrowError(/used twice/)
  })
})

const items = (html: string): string[] => [...html.matchAll(/<li class="game"[\s\S]*?<\/li>/g)].map((m) => m[0])

describe('game list', () => {
  it('ships the six games with their lines, statuses and icons, in order', () => {
    expect(GAMES.map((g) => [g.name, g.line, GAME_STATUS_LABELS[g.status], g.icon])).toEqual([
      ['Half Baked', 'Cut the cake in half. You get one cut.', 'Playable here', 'cake'],
      ["The Judge's Rule", "Test cards, work out the Judge's secret rule, then call it.", 'Being built', 'cards'],
      ['Draw Blind', 'Draw a circle without seeing your line.', 'Idea', 'blind'],
      ['Margin of Error', 'The splat disappears. Draw the smallest box it will fit inside when it returns.', 'Idea', 'splat'],
      ['Chalk Auction', 'Split six chalk sticks between three prizes. Highest bid takes each.', 'Idea', 'chalk'],
      ['Fix the Route', "Turn one arrow to send the parcel to the Judge's desk.", 'Idea', 'route'],
    ])
  })

  it('links "Playable here" back to the cake and keeps every other status plain text', () => {
    const list = items(renderGames(GAMES))
    expect(list).toHaveLength(6)
    for (const [i, html] of list.entries()) {
      const g = GAMES[i] as GameEntry
      expect(html).toContain(`data-icon="${g.icon}"`)
      if (g.status === 'playable') expect(html).toContain(`<p class="game__status"><a class="game__play" href="${DEMO_ANCHOR}">Playable here</a></p>`)
      else {
        expect(html).toContain(`<p class="game__status">${GAME_STATUS_LABELS[g.status]}</p>`)
        expect(html).not.toMatch(/<a\b|<button\b/)
      }
    }
  })

  it('takes a seventh entry, reusing an icon, without anything else changing', () => {
    const more = [...GAMES, { name: 'Seventh', line: 'One more line.', status: 'idea', icon: 'cake' } as GameEntry]
    const list = items(renderGames(more))
    expect(list).toHaveLength(7)
    expect(list.slice(0, 6)).toEqual(items(renderGames(GAMES)))
  })

  it('rejects an unknown icon or status', () => {
    const bad = (g: Partial<GameEntry>) => renderGames([{ ...GAMES[2]!, ...g } as GameEntry])
    expect(() => bad({ icon: 'nope' as GameEntry['icon'] })).toThrowError(/unknown icon "nope"/)
    expect(() => bad({ status: 'soon' as GameEntry['status'] })).toThrowError(/unknown status "soon"/)
  })
})
