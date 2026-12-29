// Spotify's own album, playlist and artist pages, in a floating sleeve over the room, as nibify's own pulled-out
// sleeve was: the body class nib-sleeve (the look is in nibify.css), and a ✕ in its corner. ✕ and Esc close it,
// which is Spotify's own Back, so it goes back to where it opened from, the 2D view or anywhere else. On an album
// or a playlist, the header's cover becomes nibify's own sleeve with its record (parts/PageSleeve.svelte).
// Opened from the 2D view, the 2D view stays underneath as you left it (Spotify swaps it out, so a still copy of it,
// taken as you leave), a little dimmed; a click on it closes the sleeve, as nibify's own did. Only when an album opens
// in Spotify's sleeve (settings pagesFloat); otherwise pages fill the main view.
import { every } from './beat';
import { typedIn } from './focus';
import { mount, unmount } from 'svelte';
import PageSleeve from '../parts/PageSleeve.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { keepInside } from '../spotify/keep';
import { HOME_LANDED, LANDING, holdPage } from './fly';
import { VIEW_PATHS } from '../home';
import { pageRoomNow, paintOwn, warmPage } from './room.svelte';
import { coverHttps } from './imageUrl';
import { pagesFloat } from './settings.svelte';
import { timed } from './lag';
import { refreshMarks } from './marks';

/** pages that float in the sleeve once one was pulled out of the 2D view: everything a playlist or an album opens */
const PAGES = /^\/(album|playlist|artist|user|track|show|episode)\//;

/** a page's picture across the top, as nibify.css fades it */
const HEADER_PICTURES = ".under-main-view, [data-testid='background-image'], .main-entityHeader-background, .main-entityHeader-backgroundImage";
/** pages in their own picture's colours and blur, in the sleeve or not */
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
    const el = [...document.querySelectorAll<HTMLElement>(`.Root__main-view ${sel}`)].find((e) => !e.closest('.nib-home-under, .nib-page-still'));
    const url = el && (el.style.backgroundImage || getComputedStyle(el).backgroundImage).match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    if (url && !url.startsWith('data:')) return url;
  }
  const photo = document.querySelector<HTMLImageElement>('.Root__main-view .under-main-view img');
  if (photo?.currentSrc && !photo.currentSrc.startsWith('data:')) return photo.currentSrc;
  for (const sel of LANDING.cover) {
    const el = [...document.querySelectorAll(`.Root__main-view ${sel}`)].find((e) => !e.closest('.nib-home-under, .nib-page-still, .nib-page-sleeve'));
    const img = el && (el.tagName === 'IMG' ? (el as HTMLImageElement) : el.querySelector<HTMLImageElement>('img:not(.nib-page-sleeve img)'));
    const src = img?.currentSrc || img?.getAttribute('src');
    if (src && !src.startsWith('data:')) return src;
  }
  return null;
}

export function startSleeve(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'nib-sleeve-x';
  x.setAttribute('aria-label', 'Close');
  x.title = 'Close (Esc)';
  x.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // the pages in the sleeve, oldest first: the one pulled out of the 2D view, then each one opened from it (an artist
  // from a playlist…), with its name once it's drawn. Empty: no sleeve, and Spotify's page fills its whole space.
  let trail: { path: string; title: string }[] = [];
  // ✕ closes it all: back past every page in it at once, to the 2D view, and the record flies home from where you are
  const close = () => {
    // (the page as it is, for the record to carry home, should Spotify swap it out before the way home hears of it)
    holdPage();
    if (trail.length) spotify.backBy(trail.length);
  };
  x.addEventListener('click', close);
  // and one page back inside it: just an arrow, its name saying where to ("Back to Bananas 4 Cats")
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'nib-sleeve-back';
  backBtn.addEventListener('click', () => spotify.back());
  const showBack = () => {
    const prev = trail.length >= 2 ? trail[trail.length - 2]! : null;
    const said = prev ? `Back to ${prev.title || 'the page before'}` : '';
    if (backBtn.dataset.said === said) return;
    backBtn.dataset.said = said;
    backBtn.hidden = !prev;
    backBtn.setAttribute('aria-label', said);
    backBtn.title = said;
    backBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  };
  const titleNow = () => document.querySelector(`.Root__main-view :is(${LANDING.name.join(', ')})`)?.textContent?.trim() ?? '';

  // the header's cover, dressed as nibify's sleeve; looked for again as React draws the page
  let dressed: { spot: Element; host: HTMLElement; app: ReturnType<typeof mount>; image: string | null } | null = null;
  const undress = () => {
    if (!dressed) return;
    void unmount(dressed.app);
    dressed.host.remove();
    dressed.spot.classList.remove('nib-has-sleeve');
    dressed = null;
  };
  const dress = () => {
    const [, kind, id] = spotify.location().match(/^\/(album|playlist)\/([^/?#]+)/) ?? [];
    const cover = kind ? LANDING.cover.map((s) => document.querySelector(`.Root__main-view ${s}`)).find(Boolean) : null;
    const spot = cover?.tagName === 'IMG' ? cover.parentElement : cover;
    if (dressed && (dressed.spot !== spot || !dressed.host.isConnected)) undress();
    if (!spot || dressed) return;
    const img = spot.querySelector('img') ?? (cover as HTMLImageElement | null);
    const image = coverHttps(img?.currentSrc || img?.getAttribute('src'));
    const title = document.querySelector(`.Root__main-view :is(${LANDING.name.join(', ')})`)?.textContent?.trim() ?? '';
    const host = document.createElement('span');
    host.className = 'nib-page-sleeve';
    spot.classList.add('nib-has-sleeve');
    spot.appendChild(host);
    dressed = { spot, host, image, app: mount(PageSleeve, { target: host, props: { spotify, uri: `spotify:${kind}:${id}`, image, title } }) };
  };

  // the album, playlist or artist turned over into its page has its own picture's colours, not the playing record's: its room
  // tokens are put on the page and its top bar (dark ink on a light one), and taken off again when it goes
  // (read ahead as the record was taken out, warmPage, so it's there the moment the page shows; else read now)
  const paintPage = timed('page colours', () => {
    // (floating in the sleeve or filling the whole space, opened from search or the library)
    const [, kind, id] = spotify.location().match(/^\/(album|playlist|artist)\/([^/?#]+)/) ?? [];
    const uri = kind ? `spotify:${kind}:${id}` : null;
    const main = document.querySelector<HTMLElement>('.Root__main-view');
    // (which of them it is, on the main view at once, whether or not its picture can be read: an artist's photo fades
    // as you scroll on this alone, nibify.css, as a playlist's banner does)
    if (main && main.dataset.nibOwn !== kind) {
      if (kind) main.dataset.nibOwn = kind;
      else delete main.dataset.nibOwn;
    }
    const page = main && [...main.querySelectorAll<HTMLElement>('.main-view-container')].find((c) => !c.closest('.nib-home-under, .nib-page-still'));
    const room = uri ? pageRoomNow(uri) : null;
    // (the header's picture as it is now: a playlist's often loads after its page is drawn)
    const image = uri && !room ? headerImage() : null;
    if (uri && image) void warmPage(uri, image).then((r) => r && paintPage());
    const targets = room && page ? [page, ...main!.querySelectorAll<HTMLElement>('.nib-topbar')] : [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-nib-page]')) if (!targets.includes(el) && !el.closest('.nib-page-still, .nib-drop, .nib-pull')) paintOwn(el, null);
    if (room) for (const el of targets) if (el.dataset.nibPage !== room.scheme || el.style.getPropertyValue('--nib-room') !== room.vars['--nib-room']) paintOwn(el, room);
     // (its blurred cover marked on the main view at once, for the top bar over it: marks.ts)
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
    if (drawnFrame || !OWN_ROOM.test(spotify.location())) return;
    if (!changes.some((c) => (c.target as Element).closest?.('.Root__main-view'))) return;
    if (!document.querySelector('.Root__main-view [data-nib-page]')) return paintPage();
    drawnFrame = requestAnimationFrame(() => {
      drawnFrame = 0;
      paintPage();
    });
  });
  drawn.observe(document.body, { childList: true, subtree: true });
  const dressTimer = every(() => {
    // (nobody's looking: it's all looked at again within a moment of coming back)
    if (document.hidden) return;
    // (the open page's name, for the arrow on the page after it)
    const here = trail.at(-1);
    if (here && here.path === spotify.location()) {
      const t = titleNow();
      if (t) here.title = t;
    }
    dress();
    if (document.body.classList.contains('nib-sleeve')) markSleeveParts();
    paintPage();
  }, everyMs);

  // the 2D view underneath: a still copy, kept first in Spotify's main view while the sleeve floats over it
  let under: { from: string; host: HTMLElement; match: () => void; keep: Unsubscribe; watch: MutationObserver; hold: MutationObserver; late: ReturnType<typeof setTimeout> } | null = null;
  const dropUnder = () => {
    if (!under) return;
    under.keep();
    under.watch.disconnect();
    under.hold.disconnect();
    clearTimeout(under.late);
    under = null;
  };
  // back to the 2D view: Spotify draws it afresh (empty a moment, "Loading…"), so the copy stays, now on top of it,
  // while its dim fades away as the record turns home; once the real one has its covers and the record is home, the
  // copy, the same to the pixel, fades out over it
  const leaveUnder = () => {
    const u = under;
    if (!u) return;
    under = null;
    u.watch.disconnect();
    u.hold.disconnect();
    clearTimeout(u.late);
    const { host } = u;
    host.classList.add('leaving');
    host.classList.remove('dim');
    let home = false;
    let drawn = false;
    // (or it says there's nothing to show: no covers will come)
    const realCovers = () => [...document.querySelectorAll('.acc-card[data-uri], .acc-tile[data-uri], .acc-empty')].some((c) => !c.closest('.nib-home-under'));
    // scrolled or pressed already: that's done to the real one, which mustn't stay behind its picture
    let asked = false;
    // (the browser has scrolled by the time the wheel is heard: the real one isn't put back where the copy is then)
    let scrolled = false;
    const HANDS = ['wheel', 'pointerdown', 'keydown'] as const;
    const hand = (e: Event) => {
      if (drawn && e.type === 'wheel') scrolled = true;
      // (the record on its way home, a moment: it lands first. The wheel often still turns from the page left)
      if (document.querySelector('.nib-flight')) return;
      asked = true;
      if (drawn) go();
    };
    for (const h of HANDS) addEventListener(h, hand, { capture: true, passive: true });
    // (once: a late check, from the wait for a 2D view that came home without its record, must not match it again
    // after the copy has gone)
    let went = false;
    const go = () => {
      if (went) return;
      went = true;
      clearTimeout(cap);
      watch.disconnect();
      removeEventListener(HOME_LANDED, landed);
      for (const h of HANDS) removeEventListener(h, hand, { capture: true });
      if (!scrolled) u.match();
      host.classList.add('gone');
      setTimeout(u.keep, 260);
    };
    const check = () => {
      if (!drawn && realCovers()) {
        drawn = true;
        u.match();
        // (no record coming home, as after a page opened from a name: a moment for the 2D view to settle)
        setTimeout(() => (home = true) && check(), 900);
      }
      if (drawn && (home || asked)) go();
    };
    const landed = () => {
      home = true;
      check();
    };
    addEventListener(HOME_LANDED, landed);
    const watch = new MutationObserver(timed('sleeve: watching', check));
    watch.observe(document.body, { childList: true, subtree: true });
    const cap = setTimeout(go, 4000);
    check();
  };
  const takeUnder = (copied: ReturnType<typeof homeUnder>, from: string) => {
    if (!copied) return;
    const { host, align, match } = copied;
    // (at the end, never moved again: its stacking puts it under the sleeve, and a move would draw it afresh)
    const keep = keepInside(host, () => document.querySelector('.Root__main-view'), { everyMs });
    // right over the real one, to the pixel, before either is drawn again
    align();
    // it dims only once the real 2D view has gone (Spotify swaps it out when its page is ready) or is hidden by the
    // cover turning over: dimmed sooner, it would do it unseen under the real one and then appear dimmed at once
    const dim = () => {
      if (host.classList.contains('dim')) return;
      // (the real 2D view wherever Spotify keeps it: any of its pages that isn't the copy)
      const real = [...document.querySelectorAll('.acc-page')].some((p) => !p.closest('.nib-home-under'));
      if (real && !document.body.classList.contains('nib-flipping')) return;
      // (a frame first, undimmed, so the fade has somewhere to start from)
      requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('dim')));
      watch.disconnect();
    };
    const watch = new MutationObserver(dim);
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    // (whatever happens, never left undimmed)
    const late = setTimeout(() => host.classList.add('dim'), 4000);
    dim();
    // and held there: as Spotify swaps its page in, the room's look for its pages changes what the copy inherits too
    // (the type), which would nudge it; lined up again in the same moment, before anything is drawn
    // (once a frame, before it's drawn: Spotify changes its page many times in one, and each look has the browser lay
    // the whole window out)
    let holding = 0;
    const hold = new MutationObserver(() => {
      holding ||= requestAnimationFrame(() => {
        holding = 0;
        align();
      });
    });
    const main = document.querySelector('.Root__main-view');
    if (main) hold.observe(main, { childList: true, subtree: true });
    under = { from, host, match, keep, watch, hold, late };
  };

  let keep: Unsubscribe | null = null;
  let keepBack: Unsubscribe | null = null;
  let at = spotify.location();
  const show = (path: string) => {
    const was = at;
    at = path;
    // (the page you were on keeps its name as it was drawn)
    const left = trail.at(-1);
    if (left && left.path === was && !left.title) left.title = titleNow();
    undress();
    if (!PAGES.test(path)) trail = [];
    // pulled out of the 2D view: a sleeve of its own (only when an album opens in Spotify's sleeve: with the drop-down
    // or nibify's own sleeve, and in Lite mode, Spotify's page fills its space, #16, #24)
    else if (was.startsWith(VIEW_PATHS['2d'])) trail = pagesFloat() ? [{ path, title: '' }] : [];
    // inside the sleeve: back a page (Spotify's Back, or the arrow), or on to one opened from it
    else if (trail.length) {
      if (trail.length >= 2 && trail[trail.length - 2]!.path === path) trail.pop();
      else if (trail.at(-1)!.path !== path) trail.push({ path, title: '' });
    }
    const on = trail.length > 0;
    showBack();
    // from the 2D view into a sleeve: the 2D view stays underneath, until the sleeve closes. Copied and measured
    // before anything changes; put in (and lined up) once the sleeve is on, so it's laid out as it will be seen.
    const copied = on && was.startsWith(VIEW_PATHS['2d']) ? homeUnder(close) : null;
    document.body.classList.toggle('nib-sleeve', on);
    if (on) markSleeveParts();
    else unmarkSleeveParts();
    // (back to the page it's a copy of; on to another of the 2D view's, an artist's discography, it just goes)
    if (!on && under?.from === path) leaveUnder();
    else if (!on || copied) dropUnder();
    takeUnder(copied, was);
    if (on && !keep) keep = keepInside(x, () => document.querySelector('.Root__main-view'), { everyMs });
    if (on && !keepBack) keepBack = keepInside(backBtn, () => document.querySelector('.Root__main-view'), { everyMs });
    if (!on && keep) {
      keep();
      keep = null;
    }
    if (!on && keepBack) {
      keepBack();
      keepBack = null;
    }
    if (on) dress();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !document.body.classList.contains('nib-sleeve')) return;
    const t = e.target as Element | null;
    if (typedIn(t) || t?.closest?.('[role="dialog"], [role="menu"]')) return;
    e.preventDefault();
    close();
  };
  show(spotify.location());
  const off = spotify.onNavigate(show);
  window.addEventListener('keydown', onEsc);
  return () => {
    off();
    drawn.disconnect();
    document.removeEventListener('scroll', onScroll, { capture: true });
    cancelAnimationFrame(frame);
    dressTimer();
    undress();
    window.removeEventListener('keydown', onEsc);
    keep?.();
    keepBack?.();
    dropUnder();
    document.body.classList.remove('nib-sleeve');
    unmarkSleeveParts();
    for (const el of document.querySelectorAll<HTMLElement>('[data-nib-page]')) paintOwn(el, null);
  };
}

/** A still copy of the 2D view as it is now (scrolled as it is, an album out of its slot left empty), to lie under
 *  the sleeve: seen but not used (inert, no ids, no album uris, so nothing takes it for the real one). A click on it
 *  calls `onclick`. Null when the 2D view isn't there. */
export function homeUnder(onclick: () => void): { host: HTMLElement; align: () => void; match: () => void } | null {
  const page = [...document.querySelectorAll('.Root__main-view .acc-page')].find((p) => !p.closest('.nib-home-under'));
  if (!page) return null;
  const view = page.closest('.main-view-container') ?? page;
  // a card you can see, and where it is on screen: once the copy is in, it's checked against it
  const originals = [view, ...view.querySelectorAll('*')];
  const top = view.getBoundingClientRect().top;
  const mark = originals.findIndex((el) => el.matches('.acc-card, .acc-tile') && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().bottom > top);
  const markBox = mark >= 0 ? originals[mark]!.getBoundingClientRect() : null;
  // (and the size of the view it was measured in: at another, the cards lie elsewhere)
  const main = view.closest('.Root__main-view');
  const sizeNow = () => {
    const r = main?.getBoundingClientRect();
    return r ? `${Math.round(r.width)} ${Math.round(r.height)}` : '';
  };
  const size = sizeNow();
  const markUri = mark >= 0 ? (originals[mark] as HTMLElement).dataset.uri : undefined;
  // (where it was scrolled: a copy starts at the top)
  const scrolled = originals.flatMap((el, i) => (el.scrollTop || el.scrollLeft ? [[i, el.scrollTop, el.scrollLeft] as const] : []));
  // the same elements, the same classes, so Spotify's and compact's styles lay it out just as the real one; only
  // what would let it be taken for the real one goes (ids, album uris), and nothing in it can be used
  const copy = view.cloneNode(true) as HTMLElement;
  const all = [copy, ...copy.querySelectorAll('*')];
  for (const el of all) {
    el.removeAttribute('id');
    // (each card still says which album it is, under another name: the record going home aims at its slot here)
    const uri = el.getAttribute('data-uri');
    if (uri) el.setAttribute('data-nib-was', uri);
    el.removeAttribute('data-uri');
  }
  copy.classList.add('nib-home-copy');
  copy.inert = true;
  // its covers are already loaded: shown at once, not one by one as a lazy picture comes into view
  for (const img of copy.querySelectorAll('img')) {
    img.removeAttribute('loading');
    img.decoding = 'sync';
  }
  const host = document.createElement('div');
  host.className = 'nib-home-under';
  host.setAttribute('aria-hidden', 'true');
  host.title = 'Back';
  host.appendChild(copy);
  host.addEventListener('click', onclick);
  /** once it's in and shown: scrolled where the real one was, and should anything still differ, moved so the card
   *  you could see sits exactly where it was */
  const align = () => {
    if (!host.isConnected) return;
    for (const [i, t, l] of scrolled) {
      const el = all[i];
      if (el) Object.assign(el, { scrollTop: t, scrollLeft: l });
    }
    const there = mark >= 0 ? all[mark]?.getBoundingClientRect() : null;
    // (not laid out, so nowhere to measure from: left as it is rather than thrown across the screen)
    if (!markBox || !there || !there.width || !markBox.width) return;
    if (sizeNow() !== size) {
      copy.style.translate = '';
      return;
    }
    // (measured with whatever move it already has, so lining it up again only ever adds what's still off)
    const [mx, my] = (copy.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
    const dx = (mx ?? 0) + markBox.left - there.left;
    const dy = (my ?? 0) + markBox.top - there.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) copy.style.translate = `${dx}px ${dy}px`;
    else copy.style.translate = '';
  };
  /** back home: the real 2D view, drawn again, scrolled so its card sits where the copy shows it (where you left it),
   *  so the copy fades into the very same picture */
  const match = () => {
    const shown = mark >= 0 ? all[mark] : undefined;
    const real = markUri ? [...document.querySelectorAll<HTMLElement>(`[data-uri="${CSS.escape(markUri)}"]`)].find((c) => !c.closest('.nib-home-under')) : undefined;
    // (the copy measured once it's gone would say its card is at the very top, and scroll the real one up there)
    if (!shown?.isConnected || !real) return;
    const want = shown.getBoundingClientRect().top;
    const now = real.getBoundingClientRect().top;
    let scroller: HTMLElement | null = real.parentElement;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    if (scroller && Math.abs(now - want) > 0.5) scroller.scrollTop += now - want;
  };
  return { host, align, match };
}

/**
 * Spotify's parts of its page that the sleeve dresses, found by what they are rather than by their class names (which
 * Spotify changes from version to version): `nib-topbar`, its top bar (where the play button and the name fade in as
 * you scroll), a low strip across the top of the main view beside the page, not in it; and `nib-colheads`, the songs'
 * column names, the part of the list that sticks as you scroll and holds the column headers.
 */
export function markSleeveParts(): void {
  const main = document.querySelector<HTMLElement>('.Root__main-view');
  if (!main) return;
  const page = [...main.querySelectorAll<HTMLElement>('.main-view-container')].find((c) => !c.closest('.nib-home-under'));
  if (!page) return;
  const top = main.getBoundingClientRect().top;
  for (let el: HTMLElement | null = page; el && el !== main; el = el.parentElement) {
    for (const beside of el.parentElement?.children ?? []) {
      if (beside === el || beside.classList.contains('nib-topbar') || beside.matches('.nib-home-under, .nib-sleeve-x, .main-view-container')) continue;
      const r = beside.getBoundingClientRect();
      if (r.height > 0 && r.height < 140 && Math.abs(r.top - top) < 12) beside.classList.add('nib-topbar');
    }
  }
  for (const head of page.querySelectorAll('[role="columnheader"]')) {
    for (let el = head.parentElement; el && el !== page; el = el.parentElement) {
      if (getComputedStyle(el).position === 'sticky') {
        el.classList.add('nib-colheads');
        break;
      }
    }
  }
}

function unmarkSleeveParts(): void {
  for (const el of document.querySelectorAll('.nib-topbar, .nib-colheads')) el.classList.remove('nib-topbar', 'nib-colheads');
}
