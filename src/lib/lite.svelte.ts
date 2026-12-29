// Lite mode (#16): body.nib-lite (and html.nib-lite) while it's on. The theme takes backdrop-filter off everything but
// full screen and 3D, the 2D view's covers lie straight, the records stand still (parts/Vinyl), and the room changes colour at once on a new song rather than fading across, a fade the whole
// window is drawn again for on every frame (nibify.css); and the 2D view opens albums straight to Spotify's page
// (settings.albumOpensNow).
import { drawnSlowly } from './drawnBy';
import { settings } from './settings.svelte';
import type { Unsubscribe } from '../spotify/adapter';

// Without Lite mode too: where the processor draws Spotify (no graphics card in use) the records turn in 30 steps a
// second, not 60 or more (body.nib-drawn-slowly, parts/Vinyl). Asked once, well after the start.
export function startLite(): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      document.body.classList.toggle('nib-lite', settings.lite);
      document.documentElement.classList.toggle('nib-lite', settings.lite);
    });
  });
  const ask = setTimeout(() => document.body.classList.toggle('nib-drawn-slowly', drawnSlowly()), 8000);
  return () => {
    stop();
    clearTimeout(ask);
    document.body.classList.remove('nib-drawn-slowly');
    document.body.classList.remove('nib-lite');
    document.documentElement.classList.remove('nib-lite');
  };
}
