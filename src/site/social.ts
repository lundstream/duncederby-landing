/** Generated offline with the same studio masters as the landing page. */
export const COVER = {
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
