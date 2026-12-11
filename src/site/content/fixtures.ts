/**
 * Test fixtures for the data-driven sections: used by the unit tests and by the browser check
 * (scripts/verify-browser.mjs), which renders them into the real page. Never shipped.
 */
import type { PlayMode } from './modes.ts'

/** One mode open (a real link), one with an empty destination, one without: two with no link. */
export const MODES_FIXTURE: readonly PlayMode[] = [
  { id: 'solo', name: 'Solo', text: 'Fixture: no destination.', destination: null },
  { id: 'party', name: 'Party', text: 'Fixture: a destination on this site.', destination: '/party/' },
  { id: 'stream', name: 'Stream', text: 'Fixture: an empty destination.', destination: '  ' },
]
