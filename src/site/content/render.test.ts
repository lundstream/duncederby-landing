import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MODES_FIXTURE } from './fixtures.ts'
import { GAMES, GAME_STATUS_LABELS, type GameEntry } from './games.ts'
import { MODES } from './modes.ts'
import { DEMO_ANCHOR, escapeHtml, modeDestination, renderGames, renderModes } from './render.ts'

/** The cards of rendered HTML, each as its own string. */
const cards = (html: string): string[] => [...html.matchAll(/<li class="mode panel"[\s\S]*?<\/li>/g)].map((m) => m[0])

describe('mode cards', () => {
  it('ships Solo, Party and Stream with no status tag, link or button of their own', () => {
    const html = renderModes(MODES)
    const list = cards(html)
    expect(MODES.map((m) => m.name)).toEqual(['Solo', 'Party', 'Stream'])
    expect(list).toHaveLength(3)
    for (const c of list) {
      expect(c).not.toMatch(/Coming|class="tag"/)
      expect(c).not.toMatch(/<a\b|<button\b|href=/)
    }
  })

  it('ships the brief copy', () => {
    expect(MODES.map((m) => m.text)).toEqual([
      'One daily challenge. Just you and the Judge.',
      'Three to eight friends, one TV, everyone on their phone. Settle it on the big screen.',
      'You play against your chat. Everyone sees who beat you.',
    ])
  })

  it('says once, above the cards, that the cake is playable and the full game is in the making', () => {
    const page = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8')
    expect(page).toContain('<h2 class="section__heading section__heading--lead" id="modes-title">Somebody has to wear the cap.</h2>')
    const line = 'The cake is playable now. The full game is in the making.'
    expect(page.split(line)).toHaveLength(2)
    expect(page.indexOf(line)).toBeLessThan(page.indexOf('<!-- landing:modes -->'))
  })

  it('turns a configured destination into a real "Play" link and gives the others none', () => {
    const [solo, party, stream] = cards(renderModes(MODES_FIXTURE))
    expect(party).toContain('<a class="btn mode__link" href="/party/">Play Party</a>')
    for (const c of [solo, stream]) expect(c).not.toMatch(/<a\b|<button\b|href=|Coming/)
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
      ['Chalk Auction', 'Secretly bid on three prizes. Who blew all their chalk on one?', 'Idea', 'chalk'],
      ['Draw Blind', 'Draw a circle without seeing your line.', 'Idea', 'blind'],
      ["The Judge's Rule", 'Show the Judge a card. He says yes or no. Can you spot his rule?', 'Being built', 'cards'],
      ['Margin of Error', 'The splat disappears. Draw the smallest box it will fit inside when it returns.', 'Idea', 'splat'],
      ['Fix the Route', "Turn one arrow to send the parcel to the Judge's desk.", 'Idea', 'route'],
    ])
  })

  it('shows every status as a bordered tag; "Playable here" is a link back to the cake, the rest plain text', () => {
    const list = items(renderGames(GAMES))
    expect(list).toHaveLength(6)
    for (const [i, html] of list.entries()) {
      const g = GAMES[i] as GameEntry
      expect(html).toContain(`data-icon="${g.icon}"`)
      if (g.status === 'playable') expect(html).toContain(`<p class="game__status"><a class="tag tag--link game__play" href="${DEMO_ANCHOR}">Playable here</a></p>`)
      else {
        expect(html).toContain(`<p class="game__status"><span class="tag">${GAME_STATUS_LABELS[g.status]}</span></p>`)
        expect(html).not.toMatch(/<a\b|<button\b/)
      }
    }
  })

  it('is headed "Inside the pack" on the page', () => {
    const page = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8')
    expect(page).toContain('<h2 class="section__heading" id="games-title">Inside the pack</h2>')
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
