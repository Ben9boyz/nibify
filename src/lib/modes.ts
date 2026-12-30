// Shuffle and repeat, as the player's buttons press them. Spotify doesn't allow them everywhere (its own radio after a record
// has ended, the DJ), and its own buttons are dimmed there: so are nibify's, and pressed all the same, they say why. Repeat
// goes past a way that isn't allowed to the next one. What a press came to is kept for the Report.
import type { NowPlaying, Repeat, SpotifyAdapter } from '../spotify/adapter';
import { say, tryTo } from './say';
import { pressedTo, wayNow, waysReport } from './shuffleMemory.svelte';

const ORDER: Repeat[] = ['off', 'context', 'track'];
export const REPEAT_SAID: Record<Repeat, string> = { off: 'Repeat', context: 'Repeat all', track: 'Repeat one' };

const allowed = (now: NowPlaying, to: Repeat) => to === 'off' || !(to === 'context' ? now.cant?.repeatAll : now.cant?.repeatOne);
/** what Repeat goes to when it's pressed; null: nowhere */
export function repeatNext(now: NowPlaying): Repeat | null {
  const at = ORDER.indexOf(now.repeat);
  const to = [1, 2].map((n) => ORDER[(at + n) % 3]!).find((r) => allowed(now, r));
  return !to || to === now.repeat || (to === 'off' && now.repeat === 'off') ? null : to;
}

const pressed: string[] = [];
const note = (what: string) => {
  pressed.push(what);
  if (pressed.length > 6) pressed.shift();
};
export const modesReport = (now: NowPlaying): string => `Spotify allows shuffle ${now.cant?.shuffle ? 'NO' : 'yes'}, repeat all ${now.cant?.repeatAll ? 'NO' : 'yes'}, repeat one ${now.cant?.repeatOne ? 'NO' : 'yes'}; pressed: ${pressed.join(' | ') || '(none yet)'}; ${waysReport()}; now ${wayNow(now)}`;

/** off, on and, in a playlist, Smart Shuffle, as Spotify's own button goes round */
export async function pressShuffle(spotify: SpotifyAdapter, after: () => void): Promise<void> {
  const now = spotify.nowPlaying();
  if (now.cant?.shuffle) return note('shuffle: not allowed'), say('No shuffle on Spotify’s own radio. Play an album or a playlist.');
  const list = !!now.contextUri?.startsWith('spotify:playlist:');
  const was = wayNow(now);
  await tryTo('change shuffle', list ? spotify.cycleShuffle() : spotify.setShuffle(!now.shuffle));
  const is = spotify.nowPlaying();
  note(`shuffle from ${was}: ${wayNow(is) === was ? 'NOT changed' : wayNow(is)}`);
  pressedTo(is);
  after();
}

export async function pressRepeat(spotify: SpotifyAdapter, after: () => void): Promise<void> {
  const now = spotify.nowPlaying();
  const to = repeatNext(now);
  if (!to) return note('repeat: not allowed'), say('No repeat on Spotify’s own radio. Play an album or a playlist.');
  await tryTo('change repeat', spotify.setRepeat(to));
  const done = spotify.nowPlaying().repeat === to;
  note(`repeat ${to}: ${done ? 'done' : `NOT done, it's ${spotify.nowPlaying().repeat}`}`);
  after();
}
