// For the report: how long after Spotify says the song changed each thing on screen follows it: Spotify's own words in the
// bottom bar, the small record's cover there, the room's background; and the longest the window stood still meanwhile.
// Looked at each frame for a few seconds after a change, never otherwise, and only at what costs no layout.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

const WATCH_MS = 5000;
const KEPT = 6;
type Seen = Record<'text' | 'record' | 'background', string>;
const NAMES: (keyof Seen)[] = ['text', 'record', 'background'];

const look = (): Seen => {
  const img = document.querySelector<HTMLImageElement>('.nib-bar-record .jacket img') ?? document.querySelector<HTMLImageElement>('[data-testid="cover-art-button"] img, .main-nowPlayingWidget-coverArt img');
  return {
    text: document.querySelector('.main-nowPlayingWidget-trackInfo')?.textContent ?? '',
    record: img?.complete && img.naturalWidth ? img.src : '',
    // (the live one turns with the room's colours; the still picture under it comes when it's painted)
    background: document.documentElement.style.getPropertyValue(document.documentElement.dataset.nibDance === 'on' ? '--nib-amb' : '--nib-cover'),
  };
};

const times: string[] = [];
export const songTimes = (): string => times.join(' | ') || '(none yet)';

export function startSongTimes(spotify: SpotifyAdapter): Unsubscribe {
  let was = look();
  let cover = spotify.nowPlaying().track?.coverUrl;
  let turn = 0;
  let pressed = 0;
  const press = (e: Event) => (pressed = e.timeStamp);
  const changed = () => {
    if (document.hidden || typeof requestAnimationFrame !== 'function') return;
    const mine = ++turn;
    const at = performance.now();
    // (skipped by you: Spotify's own time from the press to saying so)
    const own = pressed && at - pressed < WATCH_MS ? `${Math.round(at - pressed)} ms from your press to Spotify saying so, then ` : '';
    const before = was;
    const after: Partial<Record<keyof Seen, number>> = {};
    let last = at;
    let still = 0;
    const frame = () => {
      if (mine !== turn) return;
      const now = performance.now();
      still = Math.max(still, now - last);
      last = now;
      was = look();
      for (const k of NAMES) if (after[k] === undefined && was[k] && was[k] !== before[k]) after[k] = Math.round(now - at);
      if (now - at < WATCH_MS && NAMES.some((k) => after[k] === undefined)) return void requestAnimationFrame(frame);
      const to = spotify.nowPlaying().track?.coverUrl;
      const same = to === cover;
      cover = to;
      pressed = 0;
      times.push(`${own}${NAMES.map((k) => `${k} ${after[k] ?? (same && k !== 'text' ? 'the same' : 'not seen to change')}`).join(', ')}, stood still ${Math.round(still)} ms`);
      if (times.length > KEPT) times.shift();
    };
    requestAnimationFrame(frame);
  };
  document.addEventListener('pointerdown', press, true);
  document.addEventListener('keydown', press, true);
  const off = spotify.onSongChange(changed);
  return () => {
    turn++;
    off();
    document.removeEventListener('pointerdown', press, true);
    document.removeEventListener('keydown', press, true);
  };
}
