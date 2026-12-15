// Spotify's library on the left again, iTunes-style (#15), behind Settings → Library on the left: body.nib-library
// while it's on, which the theme shows the library for (nibify.css), in 2D and 3D alike; and nibify's head on top
// of it (Liked Songs, Albums, Artists, the Playlists header with search and Create: parts/LibraryHead.svelte), kept
// there as React redraws the library; Spotify's own header, chips and sort hidden (nibify.css), its list held to
// playlists. Off, it's as before.
import { mount, unmount } from 'svelte';
import { settings } from './lib/settings.svelte';
import LibraryHead from './parts/LibraryHead.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepInside } from './spotify/keep';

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

export function startLibrary(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-library', settings.library);
      if (settings.library) return startHead(spotify, everyMs);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-library');
  };
}
