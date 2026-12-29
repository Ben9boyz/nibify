// Ported from nibify-old (src/renderer/src/lib/byDisc.ts: byDisc, discHeadings, whereOnRecord, needleAt), for nibify's album songs.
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
  for (const t of ordered) {
    const disc = discs.get(t.disc);
    if (disc) disc.push(t);
    else discs.set(t.disc, [t]);
  }
  return [...discs].map(([number, list]) => ({ number, tracks: list, ms: list.reduce((sum, t) => sum + t.durationMs, 0) }));
}

/** Whether the discs get headings: only when the album truly has more than one. */
export const discHeadings = (discs: readonly Disc[]): boolean => discs.length > 1;

export interface Segment<T extends OnDisc = OnDisc> {
  track: T;
  /** this song's share of the disc's running time (0–1) */
  share: number;
  /** how much of it has played (0–1) */
  fill: number;
}

export interface PlaceOnRecord<T extends OnDisc = OnDisc> {
  /** the disc the song is on: the record on the turntable */
  disc: Disc<T>;
  /** how many discs the album has */
  discs: number;
  /** the song's place on its disc, from 0 */
  index: number;
  count: number;
  /** time left on this record (this disc), from here */
  leftMs: number;
  segments: Segment<T>[];
}

/** Where a playing song sits on its record (its disc): the full-screen player's bar, its "… left" line and the needle. */
export function whereOnRecord<T extends OnDisc & { uri: string }>(discs: readonly Disc<T>[], uri: string, positionMs: number): PlaceOnRecord<T> | null {
  const disc = discs.find((d) => d.tracks.some((t) => t.uri === uri));
  if (!disc) return null;
  const index = disc.tracks.findIndex((t) => t.uri === uri);
  const current = disc.tracks[index]!;
  const pos = Math.max(0, Math.min(positionMs, current.durationMs));
  return {
    disc,
    discs: discs.length,
    index,
    count: disc.tracks.length,
    leftMs: current.durationMs - pos + disc.tracks.slice(index + 1).reduce((sum, t) => sum + t.durationMs, 0),
    segments: disc.tracks.map((track, i) => ({
      track,
      share: disc.ms > 0 ? track.durationMs / disc.ms : 0,
      fill: i < index ? 1 : i > index ? 0 : current.durationMs > 0 ? pos / current.durationMs : 0,
    })),
  };
}

/** How far the needle has crossed the record, 0 (the edge) to 1 (the centre): how much of this disc has played. */
export const needleAt = (p: PlaceOnRecord): number => Math.max(0, Math.min(1, p.segments.reduce((sum, s) => sum + s.share * s.fill, 0)));
