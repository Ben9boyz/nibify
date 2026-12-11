// Ported from nibify-old (src/renderer/src/lib/byDisc.ts: byDisc and discHeadings), for nibify's album songs.
// An album's songs by the disc they're on (Spotify's disc; each disc numbers its songs from 1). A one-disc album is
// one list of songs; only an album that truly has more than one disc gets "Disc 1", "Disc 2" headings.

interface OnDisc {
  disc: number;
  n: number;
  durationMs: number;
}

export interface Disc<T extends OnDisc = OnDisc> {
  /** the disc's own number, as Spotify gives it (1, 2, …) */
  number: number;
  tracks: T[];
  ms: number;
}

/** The songs grouped by disc, discs in order and songs in album order within each. */
export function byDisc<T extends OnDisc>(tracks: readonly T[]): Disc<T>[] {
  const ordered = [...tracks].sort((a, b) => a.disc - b.disc || a.n - b.n);
  const discs = new Map<number, T[]>();
  for (const t of ordered) discs.set(t.disc, [...(discs.get(t.disc) ?? []), t]);
  return [...discs].map(([number, list]) => ({ number, tracks: list, ms: list.reduce((sum, t) => sum + t.durationMs, 0) }));
}

/** Whether the discs get headings: only when the album truly has more than one. */
export const discHeadings = (discs: readonly Disc[]): boolean => discs.length > 1;
