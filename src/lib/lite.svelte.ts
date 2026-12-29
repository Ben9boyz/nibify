// Lite mode (#16): body.nib-lite (and html.nib-lite) while it's on. The theme takes backdrop-filter off everything but
// full screen and 3D, the 2D view's covers lie straight, the records stand still (parts/Vinyl), and the room changes colour at once on a new song rather than fading across, a fade the whole
// window is drawn again for on every frame (nibify.css); and the 2D view opens albums straight to Spotify's page
// (settings.albumOpensNow).
import { settings } from './settings.svelte';
import type { Unsubscribe } from '../spotify/adapter';

export function startLite(): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-lite', settings.lite);
      document.documentElement.classList.toggle('nib-lite', settings.lite);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-lite');
    document.documentElement.classList.remove('nib-lite');
  };
}
