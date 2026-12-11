/**
 * The poster at the top of the landing page: the painted cover, cropped for desktops and for
 * phones, imported once by scripts/import-poster.py into assets/poster/ (committed). The source is
 * kept out of Git (docs/reference/). Only these files are exempt from the palette check, and only
 * as their committed bytes (the hashes in the manifest).
 */
export const POSTER = {
  source: 'docs/reference/dunce_derby_cover_v2.png',
  dir: 'assets/poster',
  manifest: 'assets/poster/poster.json',
  /** Byte budgets per file: a phone fetches one phone file; the widest file is a desktop one. */
  budget: { phone: 150_000, wide: 350_000 },
} as const

export interface PosterFile {
  file: string
  crop: 'wide' | 'phone'
  box: [number, number, number, number]
  width: number
  height: number
  type: 'image/avif' | 'image/jpeg'
  bytes: number
  sha256: string
}

export interface PosterManifest {
  source: string
  files: PosterFile[]
}
