// The lyrics in the full-screen player (#10): which line is being sung.
import type { Lyrics } from '../spotify/adapter';

/** A line lights up a moment before it's sung, as Spotify's own Lyrics view does. */
export const AHEAD_MS = 200;

/** The line being sung at `ms` into the song: the last one that has started; -1 before the first, or when the
 *  lyrics aren't synced (there is no knowing). */
export function lineAt(lyrics: Lyrics | null, ms: number): number {
  if (!lyrics?.synced) return -1;
  let at = -1;
  for (let i = 0; i < lyrics.lines.length; i++) {
    if (lyrics.lines[i]!.ms <= ms + AHEAD_MS) at = i;
    else break;
  }
  return at;
}
