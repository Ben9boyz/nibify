// With the pressing on Shuffle: what an album's record is pressed of. Drawn by lot (pressing.ts `pressOf`), unless you
// gave that album another one yourself, which it then keeps (settings.pressFor, by its cover's name).
import { coverName, pressOf } from './pressing';
import { PRESSES, setPressFor, settings, type Press } from './settings.svelte';

export const shuffledPress = (cover: string): Press => settings.pressFor[coverName(cover)] ?? pressOf(cover, settings.randomFrom);
export const pickedFor = (cover: string): boolean => coverName(cover) in settings.pressFor;

/** The album gets the next of the pressings Shuffle picks from (of them all, with only one ticked). */
export function anotherPress(cover: string): void {
  const from = settings.randomFrom.length > 1 ? settings.randomFrom : PRESSES;
  const next = from[(from.indexOf(shuffledPress(cover)) + 1) % from.length]!;
  // (round to the one it drew: nothing to remember)
  setPressFor(coverName(cover), next === pressOf(cover, settings.randomFrom) ? null : next);
}
export const drawnPress = (cover: string): void => setPressFor(coverName(cover), null);
