// Spotify's library on the left again, iTunes-style (#15), behind Settings → Library on the left: body.nib-library
// while it's on, which the theme shows the library for (nibify.css), in 2D and 3D alike; and nibify's head on top
// of it (Liked Songs, Albums, Artists, the Playlists header with search and Create: parts/LibraryHead.svelte), kept
// there as React redraws the library; Spotify's filter chips hidden (nibify.css) and its list held to playlists; its
// header (read as Playlists, with its Create), search and sort and view picker kept, in the room's colours. With
// nibify's own list in place of Spotify's (parts/LibraryView.svelte), in whichever view Spotify's picker is set to, its
// folders opening in it, or flat with Folders off (#20). Off, it's as before. With Spotify's Home (Settings → Home) none of this: Spotify's own library, only in the room's colours
// (body.nib-left, which nibify's has too).
import { every } from './lib/beat';
import { mount, unmount } from 'svelte';
import { settings } from './lib/settings.svelte';
import { libraryView, type LibraryView as View } from './lib/libraryTree';
import LibraryHead from './parts/LibraryHead.svelte';
import LibraryView from './parts/LibraryView.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepAfter, keepInside } from './spotify/keep';
import { timed } from './lib/lag';

const LIBRARY = '#Desktop_LeftSidebar_Id';
/** Spotify's own Playlists filter chip: its list held to playlists (no podcasts, books, albums or artists), since its
 *  rows carry nothing that tells a podcast from a playlist. Its row found by its place too, after Spotify's header: on the
 *  Mac it has no main-yourLibraryX-filterArea (the owner's Mac Report). */
const PLAYLISTS_CHIP = ':is(.main-yourLibraryX-filterArea, .main-yourLibraryX-libraryContainer > div:first-child > :not(header)) [aria-label="Playlists"]';
const STATES = ['aria-checked', 'aria-pressed', 'aria-selected'];
const chosen = (chip: Element) => STATES.some((a) => chip.getAttribute(a) === 'true');
/** (a chip that doesn't say whether it's chosen is let be: pressing it blind could undo the filter) */
const says = (chip: Element) => STATES.some((a) => chip.hasAttribute(a));

/** Chooses Spotify's Playlists filter, once for each chip React draws (pressing it twice would undo it). */
function holdToPlaylists(everyMs: number): Unsubscribe {
  const pressed = new WeakSet<Element>();
  const check = () => {
    const chip = document.querySelector<HTMLElement>(PLAYLISTS_CHIP);
    if (!chip || !says(chip) || chosen(chip) || pressed.has(chip)) return;
    pressed.add(chip);
    chip.click();
  };
  check();
  const timer = every(timed('library: placing', check), everyMs);
  return () => {
    timer();
    // (Spotify's own list is seen again: whole, not held to what nibify chose for it)
    const chip = document.querySelector<HTMLElement>(PLAYLISTS_CHIP);
    if (chip && pressed.has(chip) && chosen(chip)) chip.click();
  };
}

function startHead(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  const host = document.createElement('div');
  host.className = 'nib-library-head-host';
  const app = mount(LibraryHead, { target: host, props: { spotify } });
  const stop = keepInside(host, () => document.querySelector(LIBRARY), { first: true, everyMs });
  const stopFilter = holdToPlaylists(everyMs);
  return () => {
    stop();
    stopFilter();
    void unmount(app);
  };
}

type Shown = View & { collapsed: boolean };

/** nibify's own list under Spotify's search, in place of Spotify's (body.nib-library-own) */
function startView(spotify: SpotifyAdapter, view: Shown, everyMs: number): Unsubscribe {
  document.body.classList.add('nib-library-own');
  const host = document.createElement('div');
  host.className = 'nib-library-view-host';
  const app = mount(LibraryView, { target: host, props: { spotify, view } });
  const stop = keepAfter(host, () => document.querySelector('.main-yourLibraryX-rootListHeader'), { everyMs });
  return () => {
    stop();
    void unmount(app);
    document.body.classList.remove('nib-library-own');
  };
}

/** Spotify's sort and view picker: the button by the search whose label ends in "view" ("Creator, Compact grid view") */
const pickerLabel = () =>
  [...document.querySelectorAll('.main-yourLibraryX-rootListHeader button[aria-label]')].map((b) => b.getAttribute('aria-label')!).find((l) => /,.*\bview$/i.test(l)) ?? null;

/** Spotify's picker and whether its library is collapsed, read again as they change. Collapsed, Spotify draws no
 *  picker: the view chosen stays. */
function watchView(view: Shown, everyMs: number): Unsubscribe {
  // (it changes width as it collapses: seen at once, not at the next look)
  let nav: Element | null = null;
  const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => read());
  const read = () => {
    const collapsed = !!document.querySelector('.main-yourLibraryX-headerIsCollapsed');
    if (collapsed !== view.collapsed) view.collapsed = collapsed;
    const now = document.querySelector(LIBRARY);
    if (now !== nav) {
      resized?.disconnect();
      if (now) resized?.observe(now);
      nav = now;
    }
    const head = document.querySelector('.nib-library-head-host');
    if (head && head.classList.contains('nib-library-shut') !== collapsed) head.classList.toggle('nib-library-shut', collapsed);
    const label = pickerLabel();
    if (!label) return;
    const as = libraryView(label);
    if (as.layout !== view.layout) view.layout = as.layout;
    if (as.compact !== view.compact) view.compact = as.compact;
    if (as.sort !== view.sort) view.sort = as.sort;
  };
  read();
  const timer = every(timed('library: reading', read), everyMs);
  return () => {
    timer();
    resized?.disconnect();
  };
}

/** how far over the page Spotify's library lies once it's opened over it (px; beside it, it ends where the page starts) */
const OVER = 80;
/** Spotify's own library can be opened over the page: marked then (body.nib-library-wide), since it's see-through. */
function watchWide(everyMs: number): Unsubscribe {
  let nav: Element | null = null;
  const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => read());
  const read = () => {
    const now = document.querySelector('.Root__nav-bar');
    if (now !== nav) {
      resized?.disconnect();
      if (now) resized?.observe(now);
      nav = now;
    }
    const page = document.querySelector('.Root__main-view');
    const wide = !!now && !!page && now.getBoundingClientRect().right > page.getBoundingClientRect().left + OVER;
    if (document.body.classList.contains('nib-library-wide') !== wide) document.body.classList.toggle('nib-library-wide', wide);
  };
  read();
  const timer = every(timed('library: how wide', read), everyMs);
  return () => {
    timer();
    resized?.disconnect();
    document.body.classList.remove('nib-library-wide');
  };
}

export function startLibrary(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const view = $state<Shown>({ ...libraryView(null), collapsed: false });
  const stop = $effect.root(() => {
    // (Spotify's Home chosen: Spotify's own library with it, as Spotify has it, whatever nibify's is set to)
    const theirs = $derived(settings.home === 'spotify');
    const ours = $derived(settings.library && !theirs);
    $effect(() => {
      document.body.classList.toggle('nib-left', ours || theirs);
      document.body.classList.toggle('nib-library', ours);
      if (ours) return startHead(spotify, everyMs);
    });
    $effect(() => {
      const on = ours && settings.libraryDynamic;
      document.body.classList.toggle('nib-library-dynamic', on);
      // (and on the page itself, for nibify.css: once html:has(body…), asked again on every change in the window)
      document.documentElement.classList.toggle('nib-library-dynamic', on);
    });
    $effect(() => {
      if (theirs) return watchWide(everyMs);
    });
    $effect(() => {
      if (ours) return watchView(view, everyMs);
    });
    $effect(() => {
      if (ours) return startView(spotify, view, everyMs);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-left', 'nib-library', 'nib-library-dynamic');
    document.documentElement.classList.remove('nib-library-dynamic');
  };
}
