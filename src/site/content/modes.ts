/**
 * "Three ways to play": the landing page's mode cards. The one place to edit them.
 *
 * A mode without a destination shows the status "Coming" (plain text, not a control). To open a
 * mode, set `destination` to where it is played: a path on this site ("/party/") or an https URL.
 * The card then shows a real link, "Play <name>". Anything else stops the build.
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
    text: 'A free daily challenge. Just you and the Judge. No account.',
    destination: null,
  },
  {
    id: 'party',
    name: 'Party',
    text: 'Three to eight friends, one TV, everyone on their phone. Settle it on the big screen.',
    destination: null,
  },
  {
    id: 'stream',
    name: 'Stream',
    text: "You against your own chat. They see your answer when everyone's locked theirs.",
    destination: null,
  },
]
