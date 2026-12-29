// Where the processor draws Spotify (no graphics card in use) the records turn in 30 steps a second, not 60 or more
// (body.nib-drawn-slowly, parts/Vinyl). Asked once, well after the start.
import { drawnSlowly } from './drawnBy';
import type { Unsubscribe } from '../spotify/adapter';

const ASK_MS = 8000;

export function startDrawnSlowly(): Unsubscribe {
  const ask = setTimeout(() => document.body.classList.toggle('nib-drawn-slowly', drawnSlowly()), ASK_MS);
  return () => {
    clearTimeout(ask);
    document.body.classList.remove('nib-drawn-slowly');
  };
}
