// How a record is filed: by artist, as a record shop does it. "The Beatles" goes under B.
export const fileUnder = (artist: string): string => artist.replace(/^the\s+/i, '').trim()

/** spotify:album:4aawyAB9vmqN3uQ7FjRGTy → 4aawyAB9vmqN3uQ7FjRGTy */
export const spotifyId = (uri: string): string => uri.split(':')[2] ?? ''
