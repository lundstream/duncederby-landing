/**
 * The site's social preview image: the finished cover illustration (painted, not pixel art).
 *
 * The source is kept out of Git (docs/reference/). `npm run cover:import` checks it and writes the
 * derived file, which is committed: the same pixels, re-encoded without any other chunk. The build
 * publishes it as /social-cover.png (see vite.config.ts) and index.html points og:image at it.
 * It is the one image exempt from the palette check (decisions.md); it never appears on a page.
 */
export const COVER = {
  source: 'docs/reference/dunce_derby_cover_v2_social_1200x630.png',
  derived: 'assets/social/cover-1200x630.png',
  /** Served path, without the leading slash. */
  fileName: 'social-cover.png',
  width: 1200,
  height: 630,
} as const

/** The chunks a derived PNG may contain: image data only, no metadata. */
export const COVER_CHUNKS = ['IHDR', 'IDAT', 'IEND'] as const

/** The chunk types of a PNG file, in order (never their contents). */
export function pngChunkTypes(png: Uint8Array): string[] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const types: string[] = []
  for (let o = 8; o + 8 <= png.length; ) {
    const len = view.getUint32(o)
    types.push(String.fromCharCode(...png.subarray(o + 4, o + 8)))
    o += 12 + len
  }
  return types
}
