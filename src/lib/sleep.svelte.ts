// The sleep timer (the bottom bar's moon, the sidebar's): the music stops after a while, or when the song ends. In its
// last seconds it fades out, then pauses, and the volume goes back to where it was, so the next play is as loud as ever.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const;
export const FADE_MS = 10_000;
/** the song's end is caught this long before it, between two looks */
const LAST_MS = 1_200;
const LOOK_MS = 500;

/** what the timer is set to: a time (ms since 1970), or the end of the song */
export const sleep = $state<{ at: number | 'song' | null; now: number }>({ at: null, now: 0 });

let spotify: SpotifyAdapter | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
/** the volume it's fading from */
let loud: number | null = null;

const unfade = () => {
  if (loud !== null) spotify?.setVolume(loud);
  loud = null;
};
function off(): void {
  clearInterval(timer);
  timer = undefined;
  sleep.at = null;
}
export function sleepOff(): void {
  off();
  unfade();
}

/** how long is left before the music stops; null when there's nothing to stop at (no song on) */
function left(): number | null {
  if (typeof sleep.at === 'number') return sleep.at - Date.now();
  const { track, positionMs } = spotify!.nowPlaying();
  return track?.durationMs ? track.durationMs - positionMs - LAST_MS : null;
}

function look(): void {
  if (!spotify || sleep.at === null) return;
  sleep.now = Date.now();
  const ms = left();
  if (ms === null) return;
  const now = spotify.nowPlaying();
  if (ms <= 0) {
    off();
    if (!now.paused) spotify.togglePlay();
    // (once it's quiet)
    setTimeout(unfade, 400);
  } else if (ms < FADE_MS && !now.paused && !now.muted) {
    loud ??= now.volume;
    spotify.setVolume(loud * (ms / FADE_MS));
  } else if (loud !== null) unfade(); // (another song, or wound back)
}

/** Stops the music in `minutes`, or at the end of the song. */
export function sleepIn(when: number | 'song'): void {
  sleepOff();
  sleep.now = Date.now();
  sleep.at = when === 'song' ? 'song' : Date.now() + when * 60_000;
  timer = setInterval(look, LOOK_MS);
}

/** what's left, short, for the button: "24", "song" */
export function sleepText(s: { at: number | 'song' | null; now: number }): string {
  if (s.at === null) return '';
  return s.at === 'song' ? 'song' : `${Math.max(1, Math.ceil((s.at - s.now) / 60_000))}`;
}
/** and said in full */
export const sleepSaid = (s: { at: number | 'song' | null; now: number }): string =>
  s.at === null ? 'Sleep timer' : s.at === 'song' ? 'The music stops when this song ends' : `The music stops in ${sleepText(s)} min`;

export function startSleep(adapter: SpotifyAdapter): Unsubscribe {
  spotify = adapter;
  return () => {
    sleepOff();
    spotify = null;
  };
}
