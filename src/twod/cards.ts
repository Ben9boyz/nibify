// The 2D view's album cards (and the My playlists tab's tiles), dressed as nibify's records on a table (#8). The cards are compact's (vendored
// accueil); it marks each with its album's uri (data-uri), and this, from outside React, gives each its tilt and
// marks the playing one. The look is nibify.css's: each lies at its own small angle, overlapping its neighbours a
// little; the hovered, focused or playing one straightens and lifts, and the playing one wears the room's accent.

import { timed } from '../lib/lag';

const MAX_TILT = 2.5;
const CARDS = '.acc-card[data-uri], .acc-tile[data-uri]';
/** the cards this change put on the page */
// (an open record holds none: its songs, put in as they're scrolled, aren't searched for them)
const broughtBy = (c: MutationRecord): HTMLElement[] =>
  (c.target as Element).closest?.('.nib-drop, .nib-pull') ? [] : [...c.addedNodes].flatMap((n) => (!(n instanceof HTMLElement) ? [] : n.matches(CARDS) ? [n] : [...n.querySelectorAll<HTMLElement>(CARDS)]));

/** An album's tilt in degrees, from its uri: the same every time it's drawn, between −2.5 and 2.5. */
export function tiltFor(uri: string): number {
  let h = 2166136261;
  for (let i = 0; i < uri.length; i++) h = Math.imul(h ^ uri.charCodeAt(i), 16777619);
  const unit = ((h >>> 0) % 1001) / 1000; // 0–1
  return Math.round((unit * 2 - 1) * MAX_TILT * 10) / 10;
}

export interface DressedCards {
  (): void;
  /** Marks the playing card again (after a song change). */
  refresh(): void;
}

/** Dresses every card on the page, now and as React adds more. `playing`: the uris that count as playing (the
 *  song's album, and what it plays from). Calling the result stops it. */
export function dressCards({ playing }: { playing: () => (string | null | undefined)[] }): DressedCards {
  const dress = (cards: Iterable<HTMLElement>) => {
    const now = new Set(playing().filter(Boolean));
    for (const card of cards) {
      const uri = card.dataset.uri!;
      if (!card.style.getPropertyValue('--nib-tilt')) card.style.setProperty('--nib-tilt', `${tiltFor(uri)}deg`);
      card.classList.toggle('nib-playing', now.has(uri));
    }
  };
  const all = () => document.querySelectorAll<HTMLElement>(CARDS);
  // (Spotify's page changes all the time: only the new cards, and at once: a frame later the browser had worked out
  // how they look, and did it all over again for their tilt)
  const seen = new MutationObserver((changes) => {
    const cards = changes.flatMap(broughtBy);
    if (cards.length) dress(cards);
  });
  seen.observe(document.body, { childList: true, subtree: true });
  dress(all());
  const stop = (() => seen.disconnect()) as DressedCards;
  // (asked every second: the covers are gone through when what plays has changed, and now and then in case React has
  // drawn one's classes afresh)
  let last = '';
  let same = 0;
  stop.refresh = timed('2D: covers', () => {
    if (document.hidden) return;
    const now = playing().join();
    if (now === last && ++same < 10) return;
    last = now;
    same = 0;
    dress(all());
  });
  return stop;
}
