// Which songs have a Canvas, as far as can be told: what Spotify says of the song playing, if it does, else what was seen the
// last time it played here. Known, the Now Playing panel needn't turn into the turntable and back between two songs
// that both have one, nor wait for one that won't come (playerMode.svelte.ts). For as long as Spotify is open.
import type { Track } from '../spotify/adapter';

const KEPT = 400;
const seen = new Map<string, boolean>();
/** for the Report: the last few changes away from a Canvas, how long the next took to come, or that none did */
const waits: string[] = [];

/** true, false, or undefined: not known */
export const hasCanvas = (track: Track | null): boolean | undefined => (track ? (track.hasCanvas ?? seen.get(track.uri)) : false);

export function noteCanvas(uri: string, has: boolean): void {
  seen.delete(uri);
  seen.set(uri, has);
  if (seen.size > KEPT) seen.delete(seen.keys().next().value!);
}

export function noteWait(what: string): void {
  waits.push(what);
  if (waits.length > 8) waits.shift();
}
export const canvasReport = (): string => waits.join(' | ') || '(none yet)';
