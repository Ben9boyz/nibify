// A song in a list, as in Spotify: one press selects it, the second plays it; and one is enough on its number, which is a
// play sign under the pointer. From the keyboard (Enter, a screen reader: a click of no press at all) it plays.

/** what's pressed to play at once */
const AT_ONCE = '.n, .no';

/** a second press by one who's pressing on and on is one, and so is every other after it */
export const plays = (e: MouseEvent): boolean => e.detail === 0 || e.detail % 2 === 0 || (e.detail === 1 && e.target instanceof Element && !!e.target.closest(AT_ONCE));

/** onclick={twice(…)} on a button for a song: pressed once it's only the one selected, by having the focus (`:focus`) */
export const twice = (play: () => void) => (e: MouseEvent): void => {
  if (plays(e)) play();
  // (Safari's engine gives a pressed button none; Spotify's own keeps it)
  else (e.currentTarget as HTMLElement | null)?.focus?.({ preventScroll: true });
};
