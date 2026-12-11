/**
 * The landing page's mode cards (under "Somebody has to wear the cap."). The one place to edit
 * them.
 *
 * A mode without a destination shows no status: the section says once that the full game is in
 * the making. To open a mode, set `destination` to where it is played: a path on this site
 * ("/party/") or an https URL. The card then shows a real link, "Play <name>". Anything else stops
 * the build.
 */
export interface PlayMode {
  /** Stable id, used in the HTML (data-mode). */
  id: string
  name: string
  /** One or two short sentences. */
  text: string
  /** Where the mode is played, or null while it is coming. */
  destination: string | null
}

export const MODES: readonly PlayMode[] = [
  {
    id: 'solo',
    name: 'Solo',
    text: 'One daily challenge. Just you and the Judge.',
    destination: null,
  },
  {
    id: 'party',
    name: 'Party',
    text: '3 to 8 friends. One TV. Everyone plays on their phone.',
    destination: null,
  },
  {
    id: 'stream',
    name: 'Stream',
    text: 'You play against your chat. Everyone sees who beat you.',
    destination: null,
  },
]
