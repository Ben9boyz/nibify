// Spotify's library on the left again, iTunes-style (#15), behind Settings → Library on the left: body.nib-library
// while it's on, which the theme shows the library for (nibify.css), in 2D and 3D alike. Off, it's as before.
import { settings } from './lib/settings.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

export function startLibrary(_spotify: SpotifyAdapter): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-library', settings.library);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-library');
  };
}
