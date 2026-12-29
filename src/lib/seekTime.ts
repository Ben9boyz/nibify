// In Spotify's bottom bar: pointing at the progress line says where in the song a click would land, in a small bubble
// over the pointer (Spotify shows nothing until it's let go).
import { clock } from './format';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

const LINE = '.Root__now-playing-bar [data-testid="playback-progressbar"]';

/** where in a song of `durationMs` the pointer at `x` is, on a line from `left`, `width` wide */
export const timeAt = (x: number, line: { left: number; width: number }, durationMs: number): number =>
  line.width > 0 ? Math.min(1, Math.max(0, (x - line.left) / line.width)) * durationMs : 0;

export function startSeekTime(spotify: SpotifyAdapter): Unsubscribe {
  const bubble = document.createElement('span');
  bubble.className = 'nib-seek-time';
  bubble.setAttribute('aria-hidden', 'true');
  let line: Element | null = null;
  let length = 0;
  let at = 0;
  const hide = () => {
    line = null;
    bubble.remove();
  };
  const onMove = (e: PointerEvent) => {
    if (!line) return;
    if (!line.isConnected) return hide();
    at = e.clientX;
    const box = line.getBoundingClientRect();
    bubble.textContent = clock(timeAt(at, box, length));
    bubble.style.left = `${Math.min(box.right, Math.max(box.left, e.clientX))}px`;
    bubble.style.top = `${box.top}px`;
  };
  const onOver = (e: PointerEvent) => {
    const over = (e.target as Element | null)?.closest?.(LINE) ?? null;
    // (dragged off the line, it's still being wound)
    if (over === line || (!over && e.buttons & 1)) return;
    if (!over) return hide();
    length = spotify.nowPlaying().track?.durationMs ?? 0;
    if (!length) return;
    line = over;
    document.body.appendChild(bubble);
    onMove(e);
  };
  // (the next song may start while you point: another length, the same place)
  const offSong = spotify.onSongChange(() => {
    if (!line) return;
    length = spotify.nowPlaying().track?.durationMs ?? 0;
    if (length) bubble.textContent = clock(timeAt(at, line.getBoundingClientRect(), length));
    else hide();
  });
  const onUp = (e: PointerEvent) => line && !line.contains(e.target as Node) && hide();
  document.addEventListener('pointerover', onOver, { passive: true });
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerup', onUp, { passive: true });
  document.documentElement.addEventListener('pointerleave', hide);
  return () => {
    hide();
    offSong();
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.documentElement.removeEventListener('pointerleave', hide);
  };
}
