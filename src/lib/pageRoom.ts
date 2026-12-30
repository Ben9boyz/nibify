// Spotify's own album, playlist and artist pages in their own picture's room, wherever they were opened from: its colours
// and the picture blurred behind it (nibify.css [data-nib-page]), and an artist's wide photo, or a playlist's banner,
// fading away as the songs come up over it.
import { every } from './beat';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { COVER_PLACES } from './fly';
import { OWN_KEYS, pageRoomNow, paintOwn, warmPage } from './room.svelte';
import { coverHttps } from './imageUrl';
import { timed } from './lag';
import { refreshMarks } from './marks';
import { settings } from './settings.svelte';

/** a page's picture across the top, as nibify.css fades it */
const HEADER_PICTURES = ".under-main-view, [data-testid='background-image'], .main-entityHeader-background, .main-entityHeader-backgroundImage";
/** pages in their own picture's colours and blur */
const OWN_ROOM = /^\/(album|playlist|artist)\//;

/** an artist page's header: the wide photo behind the name (a picture set as the element's background) */
const ARTIST_HEADER = ['.under-main-view [style*="background-image"]', '[data-testid="background-image"]', '.main-entityHeader-background', '.main-entityHeader-backgroundImage'];

/** the open page's header picture, once it has loaded (null before): an artist's photo across the top, else the
 *  cover (an album's, a playlist's, or an artist's round picture when there's no photo) */
export function headerImage(): string | null {
  const found = headerSrc();
  // (Spotify's header gives a playlist's picture as a spotify: address, which can't be loaded as it is)
  return found && coverHttps(found);
}
function headerSrc(): string | null {
  for (const sel of ARTIST_HEADER) {
    const el = document.querySelector<HTMLElement>(`.Root__main-view ${sel}`);
    const url = el && (el.style.backgroundImage || getComputedStyle(el).backgroundImage).match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    if (url && !url.startsWith('data:')) return url;
  }
  const photo = document.querySelector<HTMLImageElement>('.Root__main-view .under-main-view img');
  if (photo?.currentSrc && !photo.currentSrc.startsWith('data:')) return photo.currentSrc;
  for (const sel of COVER_PLACES) {
    const el = document.querySelector(`.Root__main-view ${sel}`);
    const img = el && (el.tagName === 'IMG' ? (el as HTMLImageElement) : el.querySelector<HTMLImageElement>('img'));
    const src = img?.currentSrc || img?.getAttribute('src');
    if (src && !src.startsWith('data:')) return src;
  }
  return null;
}

/** how long a page's ground takes to turn into the next one's: as long as what's on it takes to come up (arrive.ts) */
const TURN_MS = 320;
/** from one such page to the next: the last one's ground stays this long at most, while the new cover is read */
const KEEP_MS = 1500;
/** What the page's ground was, laid over the new one and fading off it, under everything on the page: put on in one go, as
 *  the cover came to be read, it popped in (the owner's Report 19). `was`: the room it had, or null for the window's. */
function fadeGround(page: HTMLElement, was: Map<string, string> | null): void {
  if (document.hidden || typeof page.animate !== 'function' || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const old = document.createElement('div');
  old.className = 'nib-ground-was';
  old.dataset.of = was ? 'page' : 'window';
  old.setAttribute('aria-hidden', 'true');
  for (const [k, v] of was ?? []) old.style.setProperty(k, v);
  // (first in it: under one that's still on its way off)
  page.prepend(old);
  const gone = () => old.remove();
  old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TURN_MS, easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone);
}

export function startPageRooms(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  // the page has its own picture's colours, not the playing record's: its room tokens are put on it (dark ink on a light
  // one), and taken off again when it goes (read ahead as it was pressed in the 2D view, warmPage, so they're there the
  // moment the page shows; else read now)
  /** the room the page's ground is in now, and the page it's of */
  let ground: Map<string, string> | null = null;
  let groundOf: string | null = null;
  let leftAt = 0;
  const paintPage = timed('page colours', () => {
    const [, kind, id] = spotify.location().match(/^\/(album|playlist|artist)\/([^/?#]+)/) ?? [];
    // (or, chosen so in Settings, in the playing song's, as the window is)
    const uri = kind && settings.openedOwn ? `spotify:${kind}:${id}` : null;
    const main = document.querySelector<HTMLElement>('.Root__main-view');
    // (which of them it is, on the main view at once, whether or not its picture can be read: an artist's photo fades
    // as you scroll on this alone, nibify.css, as a playlist's banner does)
    if (main && main.dataset.nibOwn !== kind) {
      if (kind) main.dataset.nibOwn = kind;
      else delete main.dataset.nibOwn;
    }
    const page = main?.querySelector<HTMLElement>('.main-view-container') ?? null;
    const room = uri ? pageRoomNow(uri) : null;
    // (the header's picture as it is now: a playlist's often loads after its page is drawn)
    const image = uri && !room ? headerImage() : null;
    if (uri && image) void warmPage(uri, image).then((r) => r && paintPage());
    // (from one to the next: not back to the window's room in between)
    if (uri !== groundOf) {
      groundOf = uri;
      leftAt = Date.now();
    }
    if (uri && !room && page?.dataset.nibPage && Date.now() - leftAt < KEEP_MS) return refreshMarks();
    // (and the bar Spotify brings down over the page as it scrolls, beside it: the page's name is on it)
    const targets = room ? [page, main?.querySelector<HTMLElement>('.main-topBar-container')].filter((el) => !!el) : [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-nib-page]')) if (!targets.includes(el) && !el.closest('.nib-drop, .nib-pull')) paintOwn(el, null);
    for (const el of targets) if (el.dataset.nibPage !== room!.scheme || el.style.getPropertyValue('--nib-room') !== room!.vars['--nib-room']) paintOwn(el, room);
    if (page) {
      const now = room ? new Map(OWN_KEYS.map((k) => [k, page.style.getPropertyValue(k)] as const).filter(([, v]) => v)) : null;
      if (now?.get('--nib-room') !== ground?.get('--nib-room') || now?.get('--nib-page-cover') !== ground?.get('--nib-page-cover')) fadeGround(page, ground);
      ground = now;
    }
    // (marked at once, before it's first drawn: marks.ts)
    refreshMarks();
  });
  // how far the page is scrolled, 0 at the top to 1 a header's height down (--nib-scrolled, on the header's picture alone: on
  // the main view, every song in it was styled again at every step of a scroll): an
  // artist's photo, which Spotify keeps still under the page, fades away as the songs come up over it (nibify.css)
  let frame = 0;
  const onScroll = (e: Event) => {
    const t = e.target as HTMLElement;
    const main = t instanceof Element ? t.closest('.Root__main-view') : null;
    if (!main?.hasAttribute('data-nib-own') || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      // (in twentieths, and only when it changes)
      const v = String(Math.round(Math.min(1, t.scrollTop / 360) * 20) / 20);
      for (const el of main.querySelectorAll<HTMLElement>(HEADER_PICTURES)) if (el.style.getPropertyValue('--nib-scrolled') !== v) el.style.setProperty('--nib-scrolled', v);
    });
  };
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  // painted the moment Spotify draws the page (before the browser shows it), not on the next tick
  // (only for changes in the page: the lyrics and the time ticking on elsewhere don't count; and once it wears its
  // colours, once a frame at most, as songs scrolling in redraw it many times a frame)
  let drawnFrame = 0;
  const drawn = new MutationObserver((changes) => {
    if (drawnFrame || !settings.openedOwn || !OWN_ROOM.test(spotify.location())) return;
    if (!changes.some((c) => (c.target as Element).closest?.('.Root__main-view'))) return;
    if (!document.querySelector('.Root__main-view [data-nib-page]')) return paintPage();
    drawnFrame = requestAnimationFrame(() => {
      drawnFrame = 0;
      paintPage();
    });
  });
  drawn.observe(document.body, { childList: true, subtree: true });
  const lookTimer = every(() => {
    // (nobody's looking: it's all looked at again within a moment of coming back)
    if (document.hidden) return;
    paintPage();
  }, everyMs);

  paintPage();
  return () => {
    drawn.disconnect();
    document.removeEventListener('scroll', onScroll, { capture: true });
    cancelAnimationFrame(frame);
    cancelAnimationFrame(drawnFrame);
    lookTimer();
    for (const el of document.querySelectorAll<HTMLElement>('[data-nib-page]')) paintOwn(el, null);
    for (const el of document.querySelectorAll('.nib-ground-was')) el.remove();
  };
}
