import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
const body = page.slice(page.indexOf('<body'))
/** The page's visible text, roughly: tags and comments removed. */
const text = body.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('the landing page copy', () => {
  it('ends with the ask: one heading, one paragraph, asked once, only a return link and no form', () => {
    const section = /<section class="block invite page"[\s\S]*?<\/section>/.exec(body)?.[0] ?? ''
    expect(section).toContain(`<h2 class="section__heading" id="invite-title">What's the next cake?</h2>`)
    const paragraphs = [...section.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1])
    expect(paragraphs).toEqual(['What could everyone try on their phone that would look ridiculous on the TV? Tell me next time we talk.'])
    expect(section).not.toMatch(/<form|<input|<button/)
    expect(section.match(/<a [^>]+>/g)).toEqual(['<a href="#demo">'])
    expect(text.split('What could everyone try on their phone').length).toBe(2)
    expect(text).not.toContain('Got an idea')
  })

  it('has the headline, the studio tagline and the section headings of the brief', () => {
    expect(body).toContain('<h1 class="duel__title" id="demo-title">Cut the cake in half.</h1>')
    expect(text).toContain('Three ways to wear the cap.')
    expect(text).toContain("Mine's dead center.")
    expect(text).toContain('Somebody has to wear the cap.')
    expect(text).toContain('Inside the pack')
  })

  it('labels visit wins and preloads only the opening poses on desktop', () => {
    expect(text).toContain('WINS THIS VISIT')
    const links = page.match(/<link rel="preload"[^>]+>/g) ?? []
    expect(links).toHaveLength(6)
    for (const link of links) {
      expect(link).toContain('media="(min-width: 720px)"')
      expect(link).not.toMatch(/nervous|defeated|raised|cap-d/)
    }
  })

  it('uses no en or em dashes, and promises no match format', () => {
    expect(page).not.toMatch(/–|—|&ndash;|&mdash;/)
    expect(text).not.toMatch(/first to \w+|best of \w+|\brounds?\b|Host \d+-\d+/i)
  })
})
