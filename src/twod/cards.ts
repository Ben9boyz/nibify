// The 2D view's album cards (and the My playlists tab's tiles), dressed as nibify's records on a table (#8). The cards are compact's (vendored
// accueil); it marks each with its album's uri (data-uri), and this, from outside React, gives each its tilt and
// marks the playing one. The look is nibify.css's: each lies at its own small angle, overlapping its neighbours a
// little; the hovered, focused or playing one straightens and lifts, and the playing one wears the room's accent.

import { timed } from '../lib/lag';
import { isRecord } from '../lib/playRecord';
import type { Round } from '../lib/round';

const MAX_TILT = 2.5;
const CARDS = '.acc-card[data-uri], .acc-tile[data-uri]';
/** what's pinned at the top: neither tilted nor marked, but its ▶ is ⏸ too while it plays */
const PINS = '.acc-liked[data-pin]';
const PLAY = '.acc-play, .acc-tile-play, .acc-round:not(.is-ghost)';
/** the cards this change put on the page */
// (an open record holds none: its songs, put in as they're scrolled, aren't searched for them)
const broughtBy = (c: MutationRecord): HTMLElement[] =>
  (c.target as Element).closest?.('.nib-drop, .nib-pull') ? [] : [...c.addedNodes].flatMap((n) => (!(n instanceof HTMLElement) ? [] : n.matches(`${CARDS}, ${PINS}`) ? [n] : [...n.querySelectorAll<HTMLElement>(`${CARDS}, ${PINS}`)]));

/** An album's tilt in degrees, from its uri: the same every time it's drawn, between −2.5 and 2.5. */
export function tiltFor(uri: string): number {
  let h = 2166136261;
  for (let i = 0; i < uri.length; i++) h = Math.imul(h ^ uri.charCodeAt(i), 16777619);
  const unit = ((h >>> 0) % 1001) / 1000; // 0–1
  return Math.round((unit * 2 - 1) * MAX_TILT * 10) / 10;
}

/** Where on a square's edge `far` of the way round is, clockwise from the top's middle, as the angle seen from its centre:
 *  a sweep at an even angle would run slow at the corners and quick along the sides. In turns, 0–1. */
export function roundSquare(far: number): number {
  const along = Math.max(0, Math.min(1, far)) * 8; // eight half sides
  const side = Math.floor((along + 1) / 2); // 0 top, 1 right, 2 foot, 3 left, 4 top again
  return Math.round((side / 4 + Math.atan(along - side * 2) / (2 * Math.PI)) * 10000) / 10000;
}

/** how wide the gap between two songs is, of the whole way round */
const GAP = 0.0075;
/** The outline's gaps, one where each song begins (`cuts`, 0–1) and one at the top, as a CSS picture to mask it with. */
export function gapsRound(cuts: readonly number[]): string {
  const [on, off] = ['currentColor', 'transparent'];
  const at = (far: number) => `${roundSquare(far)}turn`;
  const stops = [`${off} ${at(GAP / 2)}`];
  let from = GAP / 2;
  for (const c of [...cuts, 1]) {
    // (a song too short to be seen between its gaps)
    if (c - GAP / 2 <= from) continue;
    stops.push(`${on} ${at(from)} ${at(c - GAP / 2)}`, `${off} ${at(c - GAP / 2)} ${at(Math.min(1, c + GAP / 2))}`);
    from = c + GAP / 2;
  }
  return `conic-gradient(${stops.join(', ')})`;
}

/** (gone through every few seconds for a hundred covers, and only the playing one's has changed) */
const drawn = new WeakMap<Round, { line: string; gaps: string }>();
const drawnOf = (r: Round) => {
  let d = drawn.get(r);
  if (!d) drawn.set(r, (d = { line: `conic-gradient(var(--nib-lit) ${roundSquare(r.far)}turn, var(--nib-dim) 0)`, gaps: r.cuts.length ? gapsRound(r.cuts) : '' }));
  return d;
};

export interface DressedCards {
  (): void;
  /** Marks the playing card again (after a song change). */
  refresh(): void;
}

/** Dresses every card on the page, now and as React adds more. `playing`: the uris that count as playing (the
 *  song's album, and what it plays from). `on`: is it going (not paused); then its ▶ is a ⏸, and pressing it is `pause`.
 *  `play`: ▶ on an album or playlist (without it, the 2D view's own). `round`: how far through it you are, for the line
 *  round its cover; `rev` changes when that does.
 *  Calling the result stops it. */
export function dressCards({ playing, on = () => false, pause = () => {}, play, round = () => null, rev = () => 0 }: {
  playing: () => (string | null | undefined)[];
  on?: () => boolean;
  pause?: () => void;
  play?: (uri: string) => Promise<void> | void;
  round?: (uri: string) => Round | null;
  rev?: () => number;
}): DressedCards {
  /** ▶ or ⏸ (nibify.css draws it), and what it's called to a screen reader: its own words back again after */
  const sign = (card: HTMLElement, going: boolean) => {
    if (card.classList.contains('nib-on') === going) return;
    card.classList.toggle('nib-on', going);
    const button = card.querySelector<HTMLElement>(PLAY);
    if (!button) return;
    for (const k of ['aria-label', 'title']) {
      const was = `nib-${k}`;
      if (going && button.hasAttribute(k)) button.setAttribute(was, button.getAttribute(k)!), button.setAttribute(k, 'Pause');
      else if (!going && button.hasAttribute(was)) button.setAttribute(k, button.getAttribute(was)!), button.removeAttribute(was);
    }
  };
  const dress = (cards: Iterable<HTMLElement>) => {
    const now = new Set(playing().filter(Boolean));
    const going = on();
    for (const card of cards) {
      sign(card, going && now.has(card.dataset.uri ?? card.dataset.pin));
      if (!card.dataset.uri) continue;
      const uri = card.dataset.uri;
      if (!card.style.getPropertyValue('--nib-tilt')) card.style.setProperty('--nib-tilt', `${tiltFor(uri)}deg`);
      card.classList.toggle('nib-playing', now.has(uri));
      const heard = round(uri);
      if (!heard) {
        if (card.dataset.nibFar) delete card.dataset.nibFar, card.style.removeProperty('--nib-round'), card.style.removeProperty('--nib-cuts');
        continue;
      }
      const { line, gaps } = drawnOf(heard);
      if (card.style.getPropertyValue('--nib-round') !== line) card.style.setProperty('--nib-round', line);
      if (card.style.getPropertyValue('--nib-cuts') !== gaps) card.style.setProperty('--nib-cuts', gaps);
      const far = heard.far === 1 ? 'all' : 'some';
      if (card.dataset.nibFar !== far) card.dataset.nibFar = far;
    }
  };
  const all = () => document.querySelectorAll<HTMLElement>(`${CARDS}, ${PINS}`);
  // (Spotify's page changes all the time: only the new cards, and at once: a frame later the browser had worked out
  // how they look, and did it all over again for their tilt)
  const seen = new MutationObserver((changes) => {
    const cards = changes.flatMap(broughtBy);
    if (cards.length) dress(cards);
  });
  seen.observe(document.body, { childList: true, subtree: true });
  dress(all());
  // (before the 2D view's own: it would start the record over)
  const press = (e: Event) => {
    const button = (e.target as Element | null)?.closest?.(PLAY);
    const card = button?.closest<HTMLElement>(`${CARDS}, ${PINS}`);
    if (!button || !card) return;
    const uri = card.dataset.uri ?? card.dataset.pin;
    const going = card.classList.contains('nib-on');
    if (!going && !(play && isRecord(uri))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (going) return pause();
    // (a long playlist is read first: the button shows it was heard)
    if (button.hasAttribute('aria-busy')) return;
    button.setAttribute('aria-busy', 'true');
    void Promise.resolve(play!(uri!)).finally(() => button.removeAttribute('aria-busy'));
  };
  document.addEventListener('click', press, true);
  const stop = (() => {
    seen.disconnect();
    document.removeEventListener('click', press, true);
  }) as DressedCards;
  // (asked every second: the covers are gone through when what plays has changed, and now and then in case React has
  // drawn one's classes afresh)
  let last = '';
  let same = 0;
  stop.refresh = timed('2D: covers', () => {
    if (document.hidden) return;
    const now = `${playing().join()} ${on()} ${rev()}`;
    if (now === last && ++same < 10) return;
    last = now;
    same = 0;
    dress(all());
  });
  return stop;
}
