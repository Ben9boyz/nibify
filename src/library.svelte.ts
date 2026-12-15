// Spotify's library on the left again, iTunes-style (#15), behind Settings → Library on the left: body.nib-library
// while it's on, which the theme shows the library for (nibify.css), in 2D and 3D alike; and nibify's head on top
// of it (Liked Songs, Albums, Artists, the Playlists header with search and Create: parts/LibraryHead.svelte), kept
// there as React redraws the library. Off, it's as before.
import { mount, unmount } from 'svelte';
import { settings } from './lib/settings.svelte';
import LibraryHead from './parts/LibraryHead.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepInside } from './spotify/keep';

const LIBRARY = '#Desktop_LeftSidebar_Id';

function startHead(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  const host = document.createElement('div');
  host.className = 'nib-library-head-host';
  const app = mount(LibraryHead, { target: host, props: { spotify } });
  const stop = keepInside(host, () => document.querySelector(LIBRARY), { first: true, everyMs });
  return () => {
    stop();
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
