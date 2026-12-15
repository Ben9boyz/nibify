// Lite mode (#16): body.nib-lite while it's on. The theme takes backdrop-filter off everything but full screen and 3D
// (nibify.css), and the 2D view opens albums straight to Spotify's page (settings.albumOpensNow).
import { settings } from './settings.svelte';
import type { Unsubscribe } from '../spotify/adapter';

export function startLite(): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-lite', settings.lite);
    });
  });
  return () => {
    stop();
    document.body.classList.remove('nib-lite');
  };
}
