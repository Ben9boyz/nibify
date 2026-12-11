// Ported from nibify-old (src/renderer/src/lib/discs.ts): the record sizes, what the sidebar needs so far.

/** A 12-inch LP (albums and EPs) or a 7-inch 45 (singles). Nibify's sidebar always shows an LP (#1). */
export type DiscSize = 'lp' | '45';

/** A 45 beside an LP: 7 inches to 12. */
export const SINGLE_SCALE = 7 / 12;
