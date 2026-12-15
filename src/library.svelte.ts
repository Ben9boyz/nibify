// Spotify's library on the left again, iTunes-style (#15), behind Settings → Library on the left: body.nib-library
// while it's on, which the theme shows the library for (nibify.css), in 2D and 3D alike; and nibify's head on top
// of it (Liked Songs, Albums, Artists, the Playlists header with search and Create: parts/LibraryHead.svelte), kept
// there as React redraws the library; Spotify's filter chips hidden (nibify.css) and its list held to playlists; its
// header (read as Playlists, with its Create), search and sort and view picker kept, in the room's colours. With
// Folders off (#20), nibify's flat list in place of Spotify's. Off, it's as before.
import { mount, unmount } from 'svelte';
import { settings } from './lib/settings.svelte';
import LibraryFlat from './parts/LibraryFlat.svelte';
import LibraryHead from './parts/LibraryHead.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepAfter, keepInside } from './spotify/keep';

const LIBRARY = '#Desktop_LeftSidebar_Id';
/** Spotify's own Playlists filter chip: its list held to playlists (no podcasts, books, albums or artists), since its
 *  rows carry nothing that tells a podcast from a playlist */
const PLAYLISTS_CHIP = '.main-yourLibraryX-filterArea [aria-label="Playlists"]';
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
  const timer = setInterval(check, everyMs);
  return () => clearInterval(timer);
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

/** Folders off (#20): nibify's flat list under Spotify's search, in place of its list (body.nib-library-flat). */
function startFlat(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  document.body.classList.add('nib-library-flat');
  const host = document.createElement('div');
  host.className = 'nib-library-flat-host';
  const app = mount(LibraryFlat, { target: host, props: { spotify } });
  const stop = keepAfter(host, () => document.querySelector('.main-yourLibraryX-rootListHeader'), { everyMs });
  return () => {
    stop();
    void unmount(app);
    document.body.classList.remove('nib-library-flat');
  };
}

export function startLibrary(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-library', settings.library);
      if (settings.library) return startHead(spotify, everyMs);
    });
    $effect(() => {
      if (settings.library && !settings.folders) return startFlat(spotify, everyMs);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-library');
  };
}
