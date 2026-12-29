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

/** Where the stylus is, from the record's middle (1: an LP's edge), with the arm at `angle`: the turntable's drawing
 *  (parts/Turntable: the arm turns round 215,25, its needle at 201.5,190.1 at rest, the platter's middle at 110,110). */
export function grooveAt(angle: number): number {
  const a = (angle * Math.PI) / 180;
  const [dx, dy] = [201.5 - 215, 190.1 - 25];
  return Math.hypot(215 + dx * Math.cos(a) - dy * Math.sin(a) - 110, 25 + dx * Math.sin(a) + dy * Math.cos(a) - 110) / 100;
}

/** The smooth gaps between a record's songs, as a background: each where the needle is as the next song starts.
 *  `gaps`: how much of the record has played at each, 0 to 1. */
export function bandsOf(gaps: readonly number[], size: DiscSize): string {
  const stops = gaps.map((g) => (grooveAt(armAngle(g, true, size)) / (size === '45' ? SINGLE_SCALE : 1)) * 100).sort((a, b) => a - b);
  const at = (n: number) => `${n.toFixed(2)}%`;
  return `radial-gradient(circle closest-side, transparent 0 ${stops.map((r) => `${at(r - 0.75)}, rgba(0, 0, 0, 0.3) ${at(r - 0.4)} ${at(r + 0.35)}, rgba(255, 255, 255, 0.16) ${at(r + 0.6)}, transparent ${at(r + 0.95)}`).join(' ')}${stops.length ? '' : '100%'})`;
}
