// In Spotify's bottom bar: pointing at the progress line says where in the song a click would land, in a small bubble
// over the pointer. Spotify has one of its own there, as the pointer rests: drawn outside the bar, under a name no Report
// has shown, so it's found by what it is (a time, just over the line, coming up as it's pointed at) and kept out of sight.
import { clock } from './format';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

const LINE = '.Root__now-playing-bar [data-testid="playback-progressbar"]';

/** where in a song of `durationMs` the pointer at `x` is, on a line from `left`, `width` wide */
export const timeAt = (x: number, line: { left: number; width: number }, durationMs: number): number =>
  line.width > 0 ? Math.min(1, Math.max(0, (x - line.left) / line.width)) * durationMs : 0;

const TIME = /^\d{1,3}:\d\d(:\d\d)?$/;
let theirsWas = '';
/** for the Report */
export const seekTimeReport = (): string => theirsWas || '(not seen yet)';

/** Spotify's own time over the line, in `root`: the whole small box it's in. */
export function theirTime(root: Node, line: Element): HTMLElement | null {
  const at = line.getBoundingClientRect();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let text = root.nodeType === Node.TEXT_NODE ? root : walk.nextNode(); text; text = walk.nextNode()) {
    if (!TIME.test(text.nodeValue?.trim() ?? '')) continue;
    let el = text.parentElement;
    if (!el || el.closest('.nib-seek-time, [data-testid="playback-position"], [data-testid="playback-duration"]')) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || box.height > 40 || box.bottom < at.top - 45 || box.bottom > at.top + 12 || box.right < at.left - 30 || box.left > at.right + 30) continue;
    for (let up = el.parentElement; up && up !== document.body && !up.contains(line); up = up.parentElement) {
      const { width, height } = up.getBoundingClientRect();
      if (width > 140 || height > 60) break;
      el = up;
    }
    return el;
  }
  return null;
}

export function startSeekTime(spotify: SpotifyAdapter): Unsubscribe {
  const bubble = document.createElement('span');
  bubble.className = 'nib-seek-time';
  bubble.setAttribute('aria-hidden', 'true');
  let line: Element | null = null;
  let length = 0;
  let at = 0;
  let theirs: HTMLElement | null = null;
  const fresh = new Set<Node>();
  const seek = (roots: Iterable<Node>) => {
    if (!line || theirs?.isConnected) return;
    for (const root of roots) {
      if (!root.isConnected || !(theirs = theirTime(root, line))) continue;
      theirs.dataset.nibTheirTime = '';
      const { parentElement: up, className } = theirs;
      theirsWas = `${theirs.localName}.${String(className)} in ${up?.localName}.${String(up?.className)}`.slice(0, 200);
      return;
    }
  };
  let frame = 0;
  const seekFresh = () => {
    if (!frame && fresh.size)
      frame = requestAnimationFrame(() => {
        frame = 0;
        seek(fresh);
      });
  };
  const came = new MutationObserver((all) => {
    for (const m of all) for (const n of m.addedNodes) if (n !== bubble) fresh.add(n);
    seekFresh();
  });
  const hide = () => {
    line = null;
    bubble.remove();
    came.disconnect();
    fresh.clear();
    // (once it has faded: the same box may be Spotify's next tooltip)
    const was = theirs;
    theirs = null;
    if (was) setTimeout(() => was !== theirs && delete was.dataset.nibTheirTime, 400);
  };
  const onMove = (e: PointerEvent) => {
    if (!line) return;
    if (!line.isConnected) return hide();
    at = e.clientX;
    const box = line.getBoundingClientRect();
    bubble.textContent = clock(timeAt(at, box, length));
    bubble.style.left = `${Math.min(box.right, Math.max(box.left, e.clientX))}px`;
    bubble.style.top = `${box.top}px`;
    seekFresh();
  };
  const onOver = (e: PointerEvent) => {
    const over = (e.target as Element | null)?.closest?.(LINE) ?? null;
    // (dragged off the line, it's still being wound)
    if (over === line || (!over && e.buttons & 1)) return;
    if (!over) return hide();
    length = spotify.nowPlaying().track?.durationMs ?? 0;
    if (!length) return;
    line = over;
    came.observe(document.body, { childList: true, subtree: true });
    // (or there already: in the bar, or in a layer of its own on the page)
    const bar = over.closest('.Root__now-playing-bar')!;
    seek([bar, ...[...document.body.children].filter((el) => !el.contains(bar) && el !== bubble && el.textContent!.length < 60)]);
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
    cancelAnimationFrame(frame);
    hide();
    offSong();
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.documentElement.removeEventListener('pointerleave', hide);
  };
}
