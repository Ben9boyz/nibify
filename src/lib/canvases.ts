// Which songs have a Canvas, as far as can be told: what Spotify says of the song playing, if it does, else what was seen the
// last time it played here. Known, the Now Playing panel needn't turn into the turntable and back between two songs
// that both have one, nor wait for one that won't come (playerMode.svelte.ts). Remembered from one start of Spotify to the next (nibify:canvases:
// a + or a - and the song's id): the wait for a song not known, two seconds of the last Canvas's picture, is once a song.
import type { Track } from '../spotify/adapter';

const KEPT = 400;
const KEY = 'nibify:canvases';
const SONG = 'spotify:track:';
const SAVE_MS = 2000;

function load(): Map<string, boolean> {
  try {
    const kept = (localStorage.getItem(KEY) ?? '').split(' ').filter((s) => /^[+-]\w+$/.test(s));
    return new Map(kept.map((s) => [SONG + s.slice(1), s[0] === '+']));
  } catch {
    return new Map();
  }
}
const seen = load();
let saving: ReturnType<typeof setTimeout> | undefined;
function save(): void {
  saving = undefined;
  try {
    localStorage.setItem(KEY, [...seen].filter(([uri]) => uri.startsWith(SONG)).map(([uri, has]) => (has ? '+' : '-') + uri.slice(SONG.length)).join(' '));
  } catch {
    // (no storage: known till Spotify closes)
  }
}
/** for the Report: the last few changes away from a Canvas, how long the next took to come, or that none did */
const waits: string[] = [];

/** true, false, or undefined: not known. While its music video is on it shows none, whatever Spotify says of the song; and one it
 *  says is there, that didn't come the last time, may not come now (the owner's Report: the last Canvas's picture stood five
 *  seconds for each). */
export const hasCanvas = (track: Track | null): boolean | undefined => {
  if (!track || track.isVideo) return false;
  const came = seen.get(track.uri);
  return track.hasCanvas && came === false ? undefined : (track.hasCanvas ?? came);
};

export function noteCanvas(uri: string, has: boolean): void {
  if (!uri) return;
  const news = seen.get(uri) !== has;
  seen.delete(uri);
  seen.set(uri, has);
  if (seen.size > KEPT) seen.delete(seen.keys().next().value!);
  if (news) saving ??= setTimeout(save, SAVE_MS);
}

export function noteWait(what: string): void {
  waits.push(what);
  if (waits.length > 8) waits.shift();
}
export const canvasReport = (): string => waits.join(' | ') || '(none yet)';
