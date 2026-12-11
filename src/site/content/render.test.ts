import { describe, expect, it } from 'vitest'
import { MODES_FIXTURE } from './fixtures.ts'
import { MODES } from './modes.ts'
import { escapeHtml, modeDestination, renderModes } from './render.ts'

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
