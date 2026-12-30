// Spotify's own Back and Forward, over a record that's open (the owner's ask): Back goes one step back in it (an artist's
// discography, a record opened from another), then puts it away; Forward opens again what Back or Esc put away. Only once
// there's nothing open are they Spotify's again, from page to page.
//
// Nothing is put in Spotify's history: it would draw the page under the record anew for each step. Its buttons are heard on
// their way in, and lit while they've something to do here though Spotify has no page that way; its keys and the mouse's
// side buttons come through its history, which asks first (the adapter's guardSteps).
import type { SpotifyAdapter } from '../spotify/adapter';

export type Way = -1 | 1;
export interface Steps {
  can(way: Way): boolean;
  /** false: nothing here that way */
  step(way: Way): boolean;
}

const NAV = '#global-nav-bar, .Root__globalNav, .main-topBar-container';
const HOLDS = '.main-globalNav-historyButtonsWrapper, .main-globalNav-historyButtons, .main-topBar-historyButtons, .main-topBar-historyButtonsWrapper, [data-testid="history-buttons"]';
const NAMED: Record<Way, string> = { [-1]: '[data-testid="top-bar-back-button"]', 1: '[data-testid="top-bar-forward-button"]' };
const SAYS: Record<Way, RegExp> = { [-1]: /^(go back|back|gå tilbake|tilbake)$/i, 1: /^(go forward|forward|gå frem|gå fremover|frem|fremover)$/i };
/** a step asked for by the history itself, only right after a press: Spotify also goes back by itself */
const PRESS_MS = 1500;

/** Spotify's button that way: by its name, where the two of them stand, or what it says */
export function stepButton(way: Way): HTMLButtonElement | null {
  const named = document.querySelector<HTMLButtonElement>(`button${NAMED[way]}`);
  if (named) return named;
  for (const box of document.querySelectorAll(HOLDS)) {
    const two = box.querySelectorAll('button');
    if (two.length === 2) return two[way < 0 ? 0 : 1]!;
  }
  for (const nav of document.querySelectorAll(NAV)) for (const b of nav.querySelectorAll('button')) if (SAYS[way].test(b.getAttribute('aria-label') ?? '')) return b;
  // (nameless in this Spotify: the two side by side just left of the views' round buttons, or of the search)
  const nav = document.querySelector('#global-nav-bar, .Root__globalNav');
  const left = (e: Element) => e.getBoundingClientRect().left;
  const ends = nav ? [...nav.querySelectorAll('.custom-navlink, form, [role="search"], .main-globalNav-searchContainer')].filter((e) => e.getBoundingClientRect().width > 0).map(left) : [];
  if (!nav || !ends.length) return null;
  const two = [...nav.querySelectorAll('button')]
    .filter((b) => b.getBoundingClientRect().width > 0 && !b.matches('.custom-navlink, .custom-navlink *, #nibify-settings *') && left(b) < Math.min(...ends))
    .sort((a, b) => left(a) - left(b))
    .slice(-2);
  return two.length === 2 && left(two[1]!) - left(two[0]!) < 60 ? two[way < 0 ? 0 : 1]! : null;
}

/** whether Spotify itself has it off, whatever the page says: its own word for it, kept beside the button */
const LIT = 'data-nib-step';
function offByItself(b: HTMLButtonElement): boolean {
  const key = Object.keys(b).find((k) => k.startsWith('__reactProps$'));
  return key ? !!(b as any)[key]?.disabled : b.hasAttribute(LIT);
}

let last = '(not pressed yet)';
/** For the Report: which buttons were found, and what the last step did. */
export const stepsReport = (): string =>
  `${([-1, 1] as const).map((w) => {
    const b = stepButton(w);
    return `${w < 0 ? 'back' : 'forward'} ${b ? (b.hasAttribute(LIT) ? 'lit by nibify' : b.disabled ? 'off' : 'on') : 'not found'}`;
  }).join(', ')}; last: ${last}`;

export function startSteps(spotify: SpotifyAdapter, steps: Steps): { show(): void; stop(): void } {
  /** lights them as they are now */
  const show = () => {
    for (const way of [-1, 1] as const) {
      const b = stepButton(way);
      if (!b) continue;
      const lit = b.hasAttribute(LIT);
      if (steps.can(way)) {
        if (!b.disabled) continue;
        b.disabled = false;
        b.setAttribute(LIT, '');
      } else if (lit) {
        const off = offByItself(b);
        b.removeAttribute(LIT);
        b.disabled = off;
      }
    }
  };
  // (one press may come by more than one road: it's one step)
  let press = { at: -Infinity, took: false };
  const onPress = (e: Event) => {
    if (e.isTrusted || e.type === 'keydown') press = { at: performance.now(), took: false };
  };
  const take = (way: Way, by: string): boolean => {
    if (press.took) return true;
    if (!steps.step(way)) return false;
    press.took = true;
    last = `${way < 0 ? 'back' : 'forward'}, by ${by}`;
    return true;
  };
  const onClick = (e: MouseEvent) => {
    if (e.button || !(e.target instanceof Element) || !e.target.closest('button')) return;
    const way = ([-1, 1] as const).find((w) => stepButton(w)?.contains(e.target as Element));
    if (!way) return;
    press = { at: performance.now(), took: false };
    if (!take(way, 'its button')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // the mouse's own Back and Forward (the window would go by itself as they're let go)
  const onSide = (e: MouseEvent) => {
    const way = e.button === 3 ? -1 : e.button === 4 ? 1 : 0;
    if (!way || !take(way, 'the mouse')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const off = spotify.guardSteps((way) => performance.now() - press.at > PRESS_MS || !take(way, "Spotify's history"));
  // (first of all: a page beneath hears the click after this)
  window.addEventListener('pointerdown', onPress, true);
  window.addEventListener('keydown', onPress, true);
  window.addEventListener('click', onClick, true);
  window.addEventListener('mouseup', onSide, true);
  return {
    show,
    stop() {
      off();
      window.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('keydown', onPress, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('mouseup', onSide, true);
    },
  };
}
