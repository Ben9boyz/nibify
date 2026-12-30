// The Now Playing panel's cards (lyrics, the queue, the artist …) as the song changes. Spotify takes some away and adds
// others whenever each has loaded, and everything under them jumped each time. Between `hold` and `release` the cards stay where
// they stood, and a new one isn't seen yet; then all glide to their places in one move, the new ones fading in. A card
// that grows or goes at any other time has the ones under it glide too. Transforms only: nothing is laid out for it.

import { afterLayout } from './afterLayout';

const HELD = 'nib-card-held';
const GLIDE = 'nib-card-glide';
const MOVE: KeyframeAnimationOptions = { duration: 520, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', id: GLIDE };

const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export interface OneMove {
  /** the column the cards are in, as React has it now (null: none) */
  watch(column: HTMLElement | null): void;
  hold(): void;
  release(): void;
  stop(): void;
}

export function oneMove(): OneMove {
  let column: HTMLElement | null = null;
  let held = false;
  /** where each stood when last looked at, down the column */
  let stood = new Map<HTMLElement, number>();
  /** … and as the hold began */
  let from: Map<HTMLElement, number> | null = null;
  /** … let go, and off to their places from there as soon as they're measured */
  let leaving: Map<HTMLElement, number> | null = null;
  let later: (() => void) | null = null;
  /** What each card is moved by. (Kept here: asked of the card, `getAnimations` has the browser style the page anew, once a
   *  card, each time the one before it had just been given one.) */
  const moved = new Map<Element, Animation[]>();
  const give = (el: Element, frames: PropertyIndexedKeyframes, how: KeyframeAnimationOptions) => {
    const one = el.animate(frames, how);
    moved.set(el, [...(moved.get(el) ?? []), one]);
    if (how.id === GLIDE) one.onfinish = () => {
      const left = (moved.get(el) ?? []).filter((a) => a !== one);
      if (left.length) moved.set(el, left);
      else moved.delete(el);
    };
  };

  /** (what's laid out as a card of its own: the wrapper round Spotify's sections isn't, nibify.css) */
  const cards = () =>
    [...(column?.children ?? [])].flatMap((el) => (el.classList.contains('nib-np-sections') ? [...el.children] : [el])).filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetHeight > 0);
  const places = () => {
    const top = column && column.offsetParent === (column.firstElementChild as HTMLElement | null)?.offsetParent ? column.offsetTop : 0;
    return new Map(cards().map((el) => [el, el.offsetTop - top]));
  };
  const clear = (el: Element) => {
    moved.get(el)?.forEach((a) => a.cancel());
    moved.delete(el);
  };
  /** (one Spotify has taken away since, too) */
  const clearAll = () => [...moved.keys()].forEach(clear);

  const looked = () => {
    const now = places();
    const before = leaving;
    leaving = null;
    if (before) {
      for (const el of now.keys()) clear(el);
      if (!document.hidden && column?.animate && !calm()) move(before, now);
    } else if (!document.hidden && column?.animate) {
      if (held) {
        from ??= stood;
        for (const [el, at] of now) {
          clear(el);
          const was = from.get(el);
          if (was === undefined) give(el, { opacity: [0, 0] }, { duration: 1, fill: 'forwards', id: HELD });
          else if (Math.abs(was - at) > 0.5) give(el, { transform: [`translateY(${was - at}px)`, `translateY(${was - at}px)`] }, { duration: 1, fill: 'forwards', id: HELD });
        }
      } else if (stood.size && !calm()) move(stood, now);
    }
    stood = now;
  };
  const move = (before: Map<HTMLElement, number>, now: Map<HTMLElement, number>) => {
    for (const [el, at] of now) {
      const was = before.get(el);
      if (was === undefined) give(el, { opacity: [0, 1] }, MOVE);
      else if (Math.abs(was - at) > 0.5) {
        clear(el);
        give(el, { transform: [`translateY(${was - at}px)`, 'none'] }, MOVE);
      }
    }
  };
  // (told after the layout and before the drawing: nothing is laid out an extra time, and no jump is seen)
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(looked) : null;

  // (let go as the words come in, in the middle of Spotify's own changes: measured after the layout, not there and then)
  const release = () => {
    if (!held) return;
    held = false;
    leaving = from;
    from = null;
    if (leaving && column) later = afterLayout(column, looked);
  };
  return {
    watch(next) {
      if (next === column) return;
      sizes?.disconnect();
      later?.();
      clearAll();
      column = next;
      stood = new Map();
      from = leaving = null;
      if (next) sizes?.observe(next);
    },
    hold() {
      held = true;
      // (the next song before the last one's were off: still held where they stood)
      from ??= leaving;
      leaving = null;
    },
    release,
    stop() {
      sizes?.disconnect();
      later?.();
      clearAll();
      column = null;
    },
  };
}
