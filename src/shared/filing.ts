// How a record is filed: by artist, as a record shop does it. "The Beatles" goes under B.
export const fileUnder = (artist: string): string => artist.replace(/^the\s+/i, '').trim()
