// Ported from nibify-old (src/renderer/src/lib/discs.ts): the record sizes, and the turntable's arm (#10).

/** A 12-inch LP (albums and EPs) or a 7-inch 45 (singles). Nibify's sidebar always shows an LP (#1). */
export type DiscSize = 'lp' | '45';

/** A 45 beside an LP: 7 inches to 12. */
export const SINGLE_SCALE = 7 / 12;

/** Where the tonearm's swing puts the stylus on the outer and the inner groove (the turntable's geometry: an LP's
 *  grooves lie at 12°–30°; a 45's, the same record at 7/12 of the size, at 28°–36°). From nibify-old. */
const GROOVES: Record<DiscSize, [number, number]> = { lp: [12, 30], '45': [28, 36] };

/** The tonearm's angle: resting at 0° while nothing is known to play, else down on the record, as far in as the
 *  needle has crossed it (0 the edge, 1 the centre: lib/byDisc's needleAt; the outer groove when not known). */
export function armAngle(needle: number | null, playing: boolean, size: DiscSize): number {
  if (needle === null && !playing) return 0;
  const [outer, inner] = GROOVES[size];
  return outer + (inner - outer) * Math.max(0, Math.min(1, needle ?? 0));
}
