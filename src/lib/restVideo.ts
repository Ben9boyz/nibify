// Spotify's Canvas (the short silent loop in its Now Playing panel) goes on playing under nibify's turntable, or under
// the sidebar, where nobody sees it: every picture of it is still decoded, many times the work of everything nibify
// does as a song plays. So it rests while it's covered, and plays on once it can be seen: when Settings → Player shows
// it, or in the 3D view, whose TV mirrors it. Never a music video, which carries the sound itself; and Spotify has the
// last word: one it keeps starting again is let be.
import { every } from './beat';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { VIEW_PATHS } from '../home';
import { timed } from './lag';
import { settings } from './settings.svelte';

const VIDEOS = '.Root__right-sidebar video';
/** Spotify's Canvases are 3 to 8 seconds */
const LONGEST_S = 20;
/** started again by Spotify this often, each time this soon after it was put to rest, it's let be (later than that, it's
 *  the music that was paused and played again) */
const TRIES = 4;
const SOON_MS = 3000;

/** a Canvas: silent, and short (or, its length untold as it's streamed in, a loop). Anything else may be what you hear */
export const isCanvas = (v: HTMLVideoElement): boolean =>
  (v.muted || v.volume === 0) && (Number.isFinite(v.duration) ? v.duration > 0 && v.duration <= LONGEST_S : v.loop);

/** Can the video in the panel be seen now, or is it mirrored? */
function seen(path: string): boolean {
  const body = document.body.classList;
  // (nibify's full screen lies over the whole window, and shows it itself: lib/canvasMirror)
  if (body.contains('nib-full')) return settings.fullCanvas !== 'off';
  if (path.startsWith(VIEW_PATHS['3d'])) return true;
  if (settings.player === 'nibify') return body.contains('nib-friends');
  return settings.player === 'original' || body.contains('nib-np-video');
}

let resting = new Map<HTMLVideoElement, { src: string; times: number; at: number }>();
/** for the Report */
export const videoReport = (): string => {
  const all = [...document.querySelectorAll<HTMLVideoElement>(VIDEOS)];
  if (!all.length) return '(none)';
  return all
    .map((v) => {
      const r = resting.get(v);
      return `${v.paused ? 'still' : 'playing'}, ${v.muted ? 'silent' : 'with sound'}${v.loop ? ', loops' : ''}, ${Number.isFinite(v.duration) ? `${v.duration.toFixed(1)} s` : 'length unknown'}${r ? (r.times > TRIES ? ', Spotify kept starting it' : `, resting (${r.times})`) : ''}`;
    })
    .join(' · ');
};

export function startRestVideo(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  let path = spotify.location();
  resting = new Map();
  const wake = (v: HTMLVideoElement) => {
    resting.delete(v);
    // (the music paused meanwhile: Spotify starts it again with the music)
    if (v.isConnected && v.paused && !spotify.nowPlaying().paused) void v.play()?.catch?.(() => {});
  };
  const look = () => {
    if (document.hidden) return;
    const on = seen(path);
    for (const v of [...resting.keys()]) if (on || !v.isConnected) wake(v);
    // (a music video playing: what's in the panel is it, whatever it looks like)
    if (on || spotify.nowPlaying().track?.isVideo) return;
    for (const v of document.querySelectorAll<HTMLVideoElement>(VIDEOS)) {
      // (a first picture of it there, so it shows at once when it's seen again)
      if (v.paused || v.readyState < 2 || !isCanvas(v)) continue;
      const src = v.currentSrc;
      const was = resting.get(v);
      if (was?.src === src && was.times > TRIES) continue;
      const times = was?.src === src && Date.now() - was.at < SOON_MS ? was.times + 1 : 1;
      resting.set(v, { src, times, at: Date.now() });
      if (times <= TRIES) v.pause();
    }
  };
  look();
  // (the full screen closing, the panel's video shown: said on the body, so it moves at once, not on the next look)
  const watch = new MutationObserver(look);
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const timer = every(timed('player: hidden video', look), everyMs);
  const off = spotify.onNavigate((to) => {
    path = to;
    look();
  });
  return () => {
    timer();
    watch.disconnect();
    off();
    for (const v of [...resting.keys()]) wake(v);
  };
}
