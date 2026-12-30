// #9: the iTunes drop-down in the 2D view. A click on an album or playlist card (compact's, marked with data-uri, #8) opens the
// album's songs under that card's grid row instead of the album page; one at a time; × or Esc closes it.
// It's placed by CSS grid itself: the drop-down is the grid's last child, given the row under the card's
// (`grid-row`) and every column, so the rows after it flow down around it. The row is worked out from the grid's
// live column count, again whenever the window or the grid changes size. In a small window the page scrolls so the
// drop-down shows, as tall as the view at most (its songs then scroll inside it), and scrolls back when it closes.
// The covers under it slide out of its way and back (slide.ts). Its songs and its cover's colours are read ahead while
// the card is pointed at, so they're there when it opens.
import { mount, unmount } from 'svelte';
import RecordStack, { type Trail } from '../parts/RecordStack.svelte';
import { opensNow } from '../lib/settings.svelte';
import { VIEW_PATHS } from '../home';
import { pageOf } from '../lib/uri';
import { barCoverAhead } from '../lib/barCover';
import { pointedAt, pointedAway } from '../lib/pointed';
import { readRecord } from '../lib/records';
import { dressIn, warmPage } from '../lib/room.svelte';
import { onceDrawn, stepInto, typedIn } from '../lib/focus';
import { OPEN, type OpenRecord } from '../lib/links';
import { slider } from './slide';
import { inSight } from './arrows';
import { heardKey, onTop } from '../lib/onTop';
import { startSteps } from './steps';
import { pullOut, type Flip, type Pulled } from './pull';
import type { SpotifyAdapter } from '../spotify/adapter';

/** The grid row (1-based) the drop-down takes: the one under the row card `index` (from 0) is on. */
export const dropRow = (index: number, columns: number): number => Math.floor(index / Math.max(1, columns)) + 2;

/** How many columns the grid has, as the browser lays it out (or as written, `repeat()` included). */
export function columnsOf(grid: HTMLElement): number {
  const tracks = getComputedStyle(grid).gridTemplateColumns || grid.style.gridTemplateColumns;
  let count = 0;
  let depth = 0;
  let word = '';
  const end = () => {
    if (word && depth === 0) count += 1;
    word = '';
  };
  for (let i = 0; i < tracks.length; i++) {
    const ch = tracks[i]!;
    const repeat = /^repeat\(\s*(\d+)\s*,/.exec(tracks.slice(i));
    if (depth === 0 && repeat) {
      // repeat(n, a b): n times the tracks inside
      let d = 0;
      let j = i + 'repeat'.length;
      for (; j < tracks.length; j++) {
        if (tracks[j] === '(') d++;
        else if (tracks[j] === ')' && --d === 0) break;
      }
      const inner = tracks.slice(tracks.indexOf(',', i) + 1, j);
      const probe = document.createElement('div');
      probe.style.gridTemplateColumns = inner;
      count += Number(repeat[1]) * Math.max(1, columnsOf(probe));
      i = j;
      word = '';
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) end();
    else word += ch;
  }
  end();
  return Math.max(1, count);
}

const GAP = 16;
const MIN_HEIGHT = 240;
/** flipped to one: the one after it is read ahead once this one has come in */
const AHEAD_MS = 260;
const REPEAT_MS = 220;

/** In a small window: how far to scroll the page so the drop-down shows (0: it already does), and how tall it may be
 *  (the whole view, less a gap at each end; then its songs scroll inside it). `drop` and `view` are on screen. */
export function fitDrop(drop: { top: number; height: number }, view: { top: number; height: number }): { scroll: number; maxHeight: number } {
  const maxHeight = Math.max(MIN_HEIGHT, view.height - 2 * GAP);
  const height = Math.min(drop.height, maxHeight);
  const over = drop.top + height - (view.top + view.height - GAP);
  if (over <= 0) return { scroll: 0, maxHeight };
  // just far enough to show all of it, never past its top
  return { scroll: Math.min(over, drop.top - (view.top + GAP)), maxHeight };
}

/** the element the 2D page scrolls in (Spotify's main view), or the page itself */
function scrollerOf(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

function scrollTo(el: HTMLElement, top: number): void {
  if (typeof el.scrollTo === 'function' && !matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    try {
      return el.scrollTo({ top, behavior: 'smooth' });
    } catch {
      // (fall through)
    }
  }
  el.scrollTop = top;
}

interface Shown {
  name: string;
  coverUrl: string | null;
}

interface Open {
  uri: string;
  card: HTMLElement;
  grid: HTMLElement;
  host: HTMLElement;
  app: ReturnType<typeof mount> & { back(): boolean; artist(uri: string): void; flipping(): Flip | undefined; forward(): boolean; canForward(): boolean; laid(): Trail };
  sized: ResizeObserver | null;
  moved: MutationObserver;
  scroller: HTMLElement;
  /** where the page was when the first drop-down opened: it goes back there when the last one closes */
  was: number;
  /** where the page was when this one opened */
  base: number;
}

/** the cards that open a drop-down: albums and playlists (Liked Songs and the rest keep compact's own click) */
const ALBUM_CARD = ':is(.acc-card, .acc-tile):is([data-uri^="spotify:album:"], [data-uri^="spotify:playlist:"])';

/** a card's own name (a tile's title is its tooltip, owner and plays included) and picture */
const shownOf = (card: HTMLElement) => ({
  name: card.querySelector('.acc-name, .acc-tile-name')?.textContent?.trim() || card.title || '',
  coverUrl: card.querySelector<HTMLImageElement>('img')?.src || null,
});

export function startDrops(spotify: SpotifyAdapter): () => void {
  let open: Open | null = null;
  /** an album turned over into nibify's own sleeve instead (Settings → Album opens → Nibify's sleeve) */
  let pulled: Pulled | null = null;
  /** the record out was opened by a link (lib/links.ts): what's known of it */
  let linked: Shown | null = null;
  const putBack = (leaving = false) => {
    const p = pulled;
    if (!p) return;
    if (!leaving) putAway();
    pulled = null;
    steps.show();
    void p.close(leaving).then(() => !leaving && p.card.isConnected && p.card.focus({ preventScroll: true }));
  };
  /** A record by its link, wherever that was, in the sleeve over the page you're at. */
  function pullLinked(uri: string, from: HTMLElement | null, shown: Shown, start = 0, trail?: Trail): void {
    const at = from ?? document.body;
    if (pulled) {
      if (pulled.uri === uri) return;
      if (pulled.swap(at, shown, 1, { uri }, trail, start)) {
        linked = shown;
        return steps.show();
      }
      putBack(true);
    }
    // (a drop-down stays down: it's there again when this goes)
    linked = shown;
    pulled = pullOut({ spotify, card: at, uri, shown, start, flip, linked: true, trail, onsteps: () => steps.show(), onclose: putBack });
    steps.show();
  }
  const onLink = (e: Event) => {
    const { uri, from } = (e as CustomEvent<OpenRecord>).detail;
    e.preventDefault();
    const img = from instanceof HTMLImageElement ? from : null;
    if (pulled?.uri === uri) return;
    // (one opened over another: Back shows the other again)
    const under = pulled && now();
    before = under ? [...before, under] : [];
    after = [];
    pullLinked(uri, img, { name: '', coverUrl: img?.currentSrc || img?.src || null });
  };
  window.addEventListener(OPEN, onLink);
  // Gone from the 2D view to another page with a record open: back there, it's opened again, the page scrolled as it was.
  // (An artist's discography lies over the view, which stays as it is behind it: there it never closed.)
  let at = spotify.location();
  interface Left {
    at: string;
    uri: string;
    was: number;
    songs: number;
    /** opened by a link, not from a cover in the view: there's none to look for */
    linked?: Shown;
    trail?: Trail;
  }
  let left: Left | null = null;
  /** how far the open record's own songs are scrolled */
  const songsAt = (host: ParentNode | null) => host?.querySelector('.songs')?.scrollTop ?? 0;
  // ── Spotify's Back and Forward (steps.ts): the records under this one, and those put away, on this page ──
  let before: Left[] = [];
  let after: Left[] = [];
  /** the record that's out, as it is, to be opened so again */
  const now = (): Left | null =>
    pulled
      ? { at, uri: pulled.uri, was: 0, songs: songsAt(document.querySelector('.nib-pull-back:not(.leaving)')), trail: pulled.laid(), ...(linked ? { linked } : {}) }
      : open && { at, uri: open.uri, was: open.was, songs: songsAt(open.host), trail: open.app.laid() };
  const putAway = () => {
    const it = now();
    if (it) after = [...after, it];
    before = [];
  };
  const forget = () => {
    before = [];
    after = [];
  };
  const inView = () => pulled ?? (open && open.card.isConnected && !behind(open.grid) ? open.app : null);
  const steps = startSteps(spotify, {
    can: (way) => (way < 0 ? !!inView() : !!inView()?.canForward() || (after.at(-1)?.at === at && (!inView() || !!pulled))),
    step(way) {
      const out = inView();
      if (onTop()) return false;
      if (way > 0) {
        if (out?.forward()) return true;
        const next = after.at(-1);
        if (!next || next.at !== at || (out && !pulled)) return false;
        const under = pulled && now();
        after = after.slice(0, -1);
        if (under) before = [...before, under];
        reopen(next, undefined, true);
        return true;
      }
      if (!out) return false;
      if (out.back()) return true;
      const under = before.at(-1);
      if (pulled && under) {
        after = [...after, now()!];
        before = before.slice(0, -1);
        reopen(under, undefined, true);
      } else if (pulled) putBack();
      else close();
      return true;
    },
  });
  let finding: ReturnType<typeof setTimeout> | undefined;
  const REOPEN_MS = 4000;
  const behind = (el: Element) => !!el.closest<HTMLElement>('.nib-home-kept')?.style.display;
  /** `over`: in the place of the one that's out */
  const reopen = (back: Left, until = Date.now() + REOPEN_MS, over = false) => {
    clearTimeout(finding);
    // (Spotify swapped the whole view out at once: the one that was open went with it)
    if (open && !open.card.isConnected) close(false, false);
    if ((!over && (open || pulled)) || spotify.location() !== back.at || Date.now() > until) return;
    if (back.linked) return pullLinked(back.uri, null, back.linked, back.songs, back.trail);
    const card = [...document.querySelectorAll<HTMLElement>(`${ALBUM_CARD}[data-uri="${CSS.escape(back.uri)}"]`)].find((c) => c.closest('.Root__main-view') && !behind(c));
    if (!card) return void (finding = setTimeout(() => reopen(back, until, over), 60));
    if (over && pulled) {
      if (pulled.swap(card, shownOf(card), 1, undefined, back.trail, back.songs)) {
        linked = null;
        return steps.show();
      }
      putBack(true);
    }
    toggle(card, back.was, back.songs, back.trail);
  };
  const moved2d = (path: string, wentBack?: boolean) => {
    const was = at;
    at = path;
    // (Home, pressed in the view itself or on the way to it, is the view with nothing open: only going back opens again
    // what was. Undefined: this Spotify doesn't say which it was)
    const afresh = wentBack === false && path.startsWith('/accueil');
    if (path === was) {
      if (afresh) (putBack(), close(false));
      return;
    }
    clearTimeout(finding);
    const was2d = now();
    forget();
    if (left?.at === path) {
      const back = left;
      left = null;
      if (afresh) return close(false, false);
      // (once the view is there again: Spotify is only now on its way to it)
      finding = setTimeout(() => reopen(back), 0);
      return;
    }
    if (pulled) {
      left = was2d && { ...was2d, at: was };
      putBack(true);
    } else if (open && was.startsWith('/accueil')) left = was2d && { ...was2d, at: was };
    steps.show();
  };
  const offNav = spotify.onNavigate(moved2d);
  // (its cover may not be there any more, or only once another tab is picked: as soon as you do something yourself, it
  // isn't looked for any longer, or it would open by itself in the middle of that)
  const ACTS = ['pointerdown', 'keydown', 'wheel'] as const; // (no clicks: nibify presses "Show more" itself)
  const busy = () => clearTimeout(finding);
  for (const act of ACTS) window.addEventListener(act, busy, { capture: true, passive: true });
  // A song held over the My playlists tab opens it, and once it's dropped you're back in the tab you came from (compact's
  // useNibHold): the drop-down it was dragged out of too, its songs scrolled as they were.
  let sprung: Left | null = null;
  const onSpring = (e: Event) => {
    if ((e as CustomEvent<string>).detail === 'out') sprung = open && { at, uri: open.uri, was: open.was, songs: songsAt(open.host) };
    else if (sprung) {
      const back = sprung;
      sprung = null;
      finding = setTimeout(() => reopen(back), 0);
    }
  };
  window.addEventListener('nibify:spring', onSpring);
  /** whether the menu that's open was opened on the record that's out, rather than on something behind it */
  let within = false;
  const onReach = (e: Event) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || t.closest('[role="menu"], [data-tippy-root], #context-menu')) return;
    if (t.closest('.nib-drop, .nib-pull')) within = true;
    // (nibify asks for Spotify's menu with a right-click of its own, elsewhere on the page: that's not you)
    else if (e.isTrusted) within = false;
  };
  const onDiscography = (e: Event) => {
    const { uri } = (e as CustomEvent<{ uri: string }>).detail;
    const stack = pulled ?? (within ? open?.app : null);
    if (!stack) return;
    e.preventDefault();
    stack.artist(uri);
  };
  /** the cover before or after the open one, as they lie in the view (the same record twice over is one) */
  const beside = (way: -1 | 1): HTMLElement | undefined => {
    const out = pulled ?? open;
    if (!out || (pulled && linked)) return undefined;
    const page = out.card.closest('.acc-page') ?? document;
    const all = [...page.querySelectorAll<HTMLElement>(ALBUM_CARD)].filter(inSight);
    // (React may have drawn its card anew)
    let i = all.includes(out.card) ? all.indexOf(out.card) : all.findIndex((c) => c.dataset.uri === out.uri);
    if (i < 0) return undefined;
    do i += way;
    while (all[i]?.dataset.uri === out.uri);
    return all[i];
  };
  const readAhead = (card: HTMLElement) => {
    const { uri } = card.dataset;
    if (!uri) return;
    readRecord(spotify, uri).catch(() => {});
    const { coverUrl } = shownOf(card);
    if (coverUrl) void warmPage(uri, coverUrl);
  };
  let nextOne: ReturnType<typeof setTimeout> | undefined;
  let focusing = () => {};
  /** Like records in a crate: the next cover's record in the place of this one. */
  const flip: Flip = {
    can: (way) => !!beside(way),
    ahead: (way) => {
      const card = beside(way);
      if (card) readAhead(card);
    },
    go(way, button = false) {
      const card = beside(way);
      if (!card) return;
      forget();
      if (pulled) {
        if (!pulled.swap(card, shownOf(card), way)) return;
      } else {
        toggle(card);
        open?.host.classList.add('flipped');
      }
      // (once it's drawn: asked for at once, all of it was laid out twice)
      focusing();
      focusing = onceDrawn(() => {
        const panel = pulled ? document.querySelector<HTMLElement>('.nib-pull') : open?.host;
        const pressed = button ? panel?.querySelector<HTMLButtonElement>(`${pulled ? '.nib-pull-back:not(.leaving) ' : ''}.flip${way > 0 ? '.next' : ':not(.next)'}:not(:disabled)`) : null;
        if (pressed) pressed.focus({ preventScroll: true });
        else if (panel) stepInto(panel);
      });
      // (you're likely to go on the same way)
      clearTimeout(nextOne);
      nextOne = setTimeout(() => flip.ahead(way), AHEAD_MS);
    },
  };
  let flipped = 0;
  const onFlip = (e: KeyboardEvent) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const host = pulled ? document.querySelector<HTMLElement>('.nib-pull') : open && !behind(open.grid) ? open.host : null;
    if (!host || typedIn(e.target)) return;
    // (an artist's discography over it has covers of its own to go through; a menu or a dialog has its own keys)
    const through = (pulled ?? open!.app).flipping();
    if (!through || onTop()) return;
    const on = e.target instanceof HTMLElement ? e.target : null;
    if (on && on !== document.body && on !== open?.card && on !== pulled?.card && !host.contains(on)) return;
    e.preventDefault();
    e.stopPropagation();
    // (held down: no quicker than they can be seen)
    if (e.repeat && performance.now() - flipped < REPEAT_MS) return;
    flipped = performance.now();
    through.go(e.key === 'ArrowRight' ? 1 : -1);
  };
  const slide = slider(() => (open ? open.host : null));
  const place = (counted?: number) => {
    if (!open) return;
    const { card, grid, host } = open;
    if (!card.isConnected || card.parentElement !== grid) return close(false);
    if (behind(grid)) return;
    const cards = [...grid.children].filter((c) => c !== host);
    const index = cards.indexOf(card);
    const columns = counted ?? columnsOf(grid);
    host.style.gridRow = String(dropRow(index, columns));
    host.style.gridColumn = '1 / -1';
    // (the notch points up at the card's column)
    host.style.setProperty('--nib-notch', `${(((index % columns) + 0.5) / columns) * 100}%`);
  };

  /** how tall the drop-down may be (only when it's news: everything in it is styled again) */
  const tallest = (host: HTMLElement, px: number) => {
    const said = `${px}px`;
    if (host.style.getPropertyValue('--nib-drop-max') !== said) host.style.setProperty('--nib-drop-max', said);
  };
  /** scrolls the page so the drop-down shows, as much of it as fits */
  const fit = (moving?: () => void) => {
    if (!open) return;
    const { host, scroller, base } = open;
    const view = scroller.getBoundingClientRect();
    const box = host.getBoundingClientRect();
    // where it would be on screen at the scroll it opened at: the same whenever this runs, mid-scroll included
    const at = scroller.scrollTop;
    const top = box.top + at - base;
    const { scroll, maxHeight } = fitDrop({ top, height: box.height }, { top: view.top, height: view.height });
    // (what else is to move, between the measuring and the changing: the page is laid out once for both)
    moving?.();
    tallest(host, maxHeight);
    if (scroll && Math.abs(at - (base + scroll)) > 1) scrollTo(scroller, base + scroll);
  };

  function close(focus = true, scrollBack = true): void {
    if (!open) return;
    if (focus) putAway();
    const { app, host, card, grid, sized, moved, scroller, was } = open;
    // (only when it's this drop-down closing for good: another opening slides them once, itself)
    const settle = focus ? slide(grid) : null;
    open = null;
    sized?.disconnect();
    moved.disconnect();
    void unmount(app);
    host.remove();
    card.removeAttribute('aria-expanded');
    settle?.();
    if (focus && card.isConnected) card.focus({ preventScroll: true });
    if (scrollBack) scrollTo(scroller, was);
    steps.show();
  }

  function toggle(card: HTMLElement, scrolled?: number, start = 0, trail?: Trail): void {
    const uri = card.dataset.uri!;
    if (pulled) return; // (one out at a time: it goes back first)
    const opens = opensNow(uri);
    if (opens === 'page') {
      // Spotify's page, filling the view; its colours read as it opens, so it shows in them at once
      close(false);
      const page = pageOf(uri);
      const { coverUrl } = shownOf(card);
      if (page && coverUrl) void warmPage(uri, coverUrl);
      if (page) spotify.navigate(page);
      return;
    }
    if (opens === 'sleeve') {
      close(false);
      linked = null;
      pulled = pullOut({ spotify, card, uri, shown: shownOf(card), start, flip, trail, onsteps: () => steps.show(), onclose: putBack });
      return steps.show();
    }
    const same = open?.uri === uri;
    const before = !same && card.parentElement ? slide(card.parentElement) : null;
    // (another album swaps it: the page goes back where it was when the first one opened)
    // (one open in the 2D view behind this page stays that view's: it's there again on the way back)
    if (open && behind(open.grid)) {
      left = { at: VIEW_PATHS['2d'], uri: open.uri, was: open.was, songs: songsAt(open.host) };
      close(false, false);
    }
    const was = scrolled ?? open?.was;
    close(same, same);
    if (same) return;
    const grid = card.parentElement;
    if (!grid) return;
    // (looked up before anything is put in: afterwards the browser would lay the page out just to answer)
    const scroller = scrollerOf(grid);
    const base = scroller.scrollTop;
    const columns = columnsOf(grid);
    const host = document.createElement('div');
    host.className = 'nib-drop';
    // (before there's anything in it)
    tallest(host, fitDrop({ top: 0, height: 0 }, { top: 0, height: scroller.getBoundingClientRect().height }).maxHeight);
    grid.appendChild(host);
    // (the card's own name and picture, for a playlist Spotify says little about)
    const shown = shownOf(card);
    // in its own cover's colours
    dressIn(host, uri, shown.coverUrl);
    // (songs that are there at once are part of the opening: the covers slide once, just before it's first drawn)
    let opening = true;
    let settle: (() => void) | null = null;
    const app = mount(RecordStack, {
      target: host,
      props: {
        spotify,
        uri,
        shown,
        start,
        flip,
        trail,
        onsteps: () => steps.show(),
        onclose: (leaving) => close(!leaving, !leaving),
        onfill: () => (settle = opening ? null : slide(grid)),
        onready: () => {
          settle?.();
          if (!opening) requestAnimationFrame(() => fit());
        },
      },
    });
    const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null;
    sized?.observe(grid);
    // (React may redraw the grid: a card that's gone takes its drop-down with it)
    const moved = new MutationObserver(() => place());
    moved.observe(grid, { childList: true });
    open = { uri, card, grid, host, app, sized, moved, scroller, was: was ?? base, base };
    card.setAttribute('aria-expanded', 'true');
    steps.show();
    place(columns);
    requestAnimationFrame(() => {
      opening = false;
      if (open?.host !== host) return;
      fit(before ?? undefined);
    });
  }

  const cardOf = (e: Event): HTMLElement | null => {
    const target = e.target as Element | null;
    const card = target?.closest?.<HTMLElement>(ALBUM_CARD);
    if (!card) return null;
    // ▶ and the card's other buttons keep their own job
    if (target !== card && target?.closest('button, a') && card.contains(target.closest('button, a'))) return null;
    return card;
  };

  const onClick = (e: MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const card = cardOf(e);
    if (!card) return;
    e.preventDefault();
    e.stopPropagation();
    if (!pulled) forget();
    toggle(card);
  };
  // Esc is heard on its way in, before Spotify has the key, which can keep it. A window or a menu over the record has it
  // instead; songs picked in the record and a field being typed in go first, and what they leave closes it on the way out.
  let kept = false;
  const escape = (e: KeyboardEvent, out: boolean) => {
    if (e.key !== 'Escape' || (out && !kept)) return;
    const wait = e.defaultPrevented ? 'used already' : !(open || pulled) ? 'nothing open' : open && behind(open.grid) ? 'behind a page' : onTop() ? 'something over it' : '';
    const first = out || wait ? '' : typedIn(e.target) && !((e.target as Element).closest('.nib-pull, .nib-drop') && !(e.target as HTMLInputElement).value) ? 'in a field' : document.querySelector(':is(.nib-pull, .nib-drop) .drop.picking') ? 'songs picked' : '';
    heardKey('esc', wait || first || 'closed it');
    kept = !!first;
    if (wait || first) return;
    e.preventDefault();
    e.stopPropagation();
    // (from an artist's discography, one step back first)
    if (pulled) return void (pulled.back() || putBack());
    if (!open!.app.back()) close();
  };
  const onEsc = (e: KeyboardEvent) => escape(e, false);
  const onEscOut = (e: KeyboardEvent) => escape(e, true);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = cardOf(e);
    if (!card || e.target !== card) return;
    e.preventDefault();
    e.stopPropagation();
    // (held down, it would open and close over and over)
    if (e.repeat) return;
    if (!pulled) forget();
    toggle(card);
    // (it lies after all the covers: from the keyboard you'd have them all to go through first)
    if (open?.card === card) stepInto(open.host);
  };

  // a card pointed at for a moment: its songs and its colours, read ahead
  const onOver = (e: PointerEvent) => {
    const card = (e.target as Element | null)?.closest?.<HTMLElement>(ALBUM_CARD);
    if (!card || (e.relatedTarget instanceof Node && card.contains(e.relatedTarget))) return;
    pointedAt(() => {
      barCoverAhead(card.querySelector('img')?.src);
      const opens = opensNow(card.dataset.uri!);
      if (card.isConnected && (opens === 'drop' || opens === 'sleeve')) readAhead(card);
    });
  };

  // (from its cover to its name it's still the same card)
  const onOut = (e: PointerEvent) => {
    const card = (e.target as Element | null)?.closest?.(ALBUM_CARD);
    if (card && !(e.relatedTarget instanceof Node && card.contains(e.relatedTarget))) pointedAway();
  };

  document.addEventListener('contextmenu', onReach, true);
  document.addEventListener('pointerdown', onReach, true);
  window.addEventListener('nibify:discography', onDiscography);
  document.addEventListener('pointerover', onOver, { passive: true });
  document.addEventListener('pointerout', onOut, { passive: true });
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('keydown', onEsc, true);
  window.addEventListener('keydown', onEscOut);
  // (first: on the open one's own cover the arrows would go from cover to cover, arrows.ts)
  window.addEventListener('keydown', onFlip, true);
  // (another height: it's never taller than the view, its songs scroll. Once the window is let be: all of it is styled again)
  let sizing: ReturnType<typeof setTimeout> | undefined;
  const resized = () => {
    place();
    clearTimeout(sizing);
    sizing = setTimeout(() => {
      if (!open || behind(open.grid)) return;
      tallest(open.host, fitDrop({ top: 0, height: 0 }, { top: 0, height: open.scroller.getBoundingClientRect().height }).maxHeight);
    }, 120);
  };
  window.addEventListener('resize', resized);
  return () => {
    close(false);
    void pulled?.close();
    pulled = null;
    pointedAway();
    clearTimeout(finding);
    clearTimeout(sizing);
    offNav();
    steps.stop();
    window.removeEventListener('nibify:spring', onSpring);
    window.removeEventListener(OPEN, onLink);
    for (const act of ACTS) window.removeEventListener(act, busy, true);
    document.removeEventListener('contextmenu', onReach, true);
    document.removeEventListener('pointerdown', onReach, true);
    window.removeEventListener('nibify:discography', onDiscography);
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointerout', onOut);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keydown', onEsc, true);
    window.removeEventListener('keydown', onEscOut);
    window.removeEventListener('keydown', onFlip, true);
    focusing();
    clearTimeout(nextOne);
    window.removeEventListener('resize', resized);
  };
}
