// The sleep timer (the bottom bar's moon, the sidebar's): the music stops after a while, or when the song or the record ends. In its
// last seconds it fades out, then pauses, and the volume goes back to where it was, so the next play is as loud as ever.
import type { Repeat, SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const;
export const FADE_MS = 10_000;
/** the song's end is caught this long before it, between two looks */
const LAST_MS = 1_200;
const LOOK_MS = 500;

type At = number | 'song' | 'record' | null;
/** what the timer is set to: a time (ms since 1970), or the end of the song or the record */
export const sleep = $state<{ at: At; now: number }>({ at: null, now: 0 });

let spotify: SpotifyAdapter | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
/** the record it stops at the end of: its songs, once Spotify has said (`first` starts it), and those heard since */
let record: { uri: string; songs: Set<string>; first: string | null; heard: Set<string> } | null = null;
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
  record = null;
}
/** the album that's playing as an album, or null (a playlist, a radio, nothing) */
export function recordOn(): string | null {
  const uri = spotify?.nowPlaying().contextUri;
  return uri?.startsWith('spotify:album:') ? uri : null;
}
function putOn(uri: string): void {
  const on = (record = { uri, songs: new Set<string>(), first: null as string | null, heard: new Set<string>() });
  spotify!.album(uri).then(
    (a) => {
      on.songs = new Set(a.songs.map((s) => s.uri));
      on.first = [...a.songs].sort((x, y) => x.disc - y.disc || x.n - y.n)[0]?.uri ?? null;
    },
    () => {},
  );
}
/** whether the record is over when the song that's on ends: nothing of it comes next, or it starts over (repeat).
 *  Songs you queued in between don't end it; what Spotify puts on after an album does. */
function lastOfRecord(shuffle: boolean, repeat: Repeat): boolean {
  const { queued, nextFrom } = spotify!.queue();
  if (queued.length) return false;
  const next = nextFrom[0]?.track;
  if (!next || !record) return true;
  const { uri, songs, first, heard } = record;
  // (a song further down the queue may come without its album: taken as one of the record's until its songs are known)
  if (songs.size ? !songs.has(next.uri) && next.album.uri !== uri : next.album.uri && next.album.uri !== uri) return true;
  // (heard already: shuffled and on repeat only, or going back a song would end it early)
  return shuffle ? repeat === 'context' && heard.has(next.uri) : next.uri === first;
}
export function sleepOff(): void {
  off();
  unfade();
}

/** how long is left before the music stops; null when there's nothing to stop at (no song on) */
function left(): number | null {
  if (typeof sleep.at === 'number') return sleep.at - Date.now();
  const { track, positionMs, shuffle, repeat } = spotify!.nowPlaying();
  if (!track?.durationMs) return null;
  const ms = track.durationMs - positionMs - LAST_MS;
  if (sleep.at === 'record') {
    // (another record put on: that one's end. Something that isn't a record: this song's)
    const on = recordOn();
    if (!on) sleep.at = 'song';
    else {
      if (on !== record?.uri) putOn(on);
      record!.heard.add(track.uri);
      if (ms < FADE_MS && !lastOfRecord(shuffle, repeat)) return FADE_MS;
    }
  }
  return ms;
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

/** Stops the music in `minutes`, or at the end of the song or the record. */
export function sleepIn(when: number | 'song' | 'record'): void {
  sleepOff();
  sleep.now = Date.now();
  sleep.at = typeof when === 'number' ? sleep.now + when * 60_000 : when;
  if (when === 'record') look();
  timer = setInterval(look, LOOK_MS);
}

/** what's left, short, for the button: "24", "song", "record" */
export function sleepText(s: { at: At; now: number }): string {
  if (s.at === null) return '';
  return typeof s.at === 'string' ? s.at : `${Math.max(1, Math.ceil((s.at - s.now) / 60_000))}`;
}
/** and said in full */
export const sleepSaid = (s: { at: At; now: number }): string =>
  s.at === null ? 'Sleep timer' : typeof s.at === 'string' ? `The music stops when this ${s.at} ends` : `The music stops in ${sleepText(s)} min`;

export function startSleep(adapter: SpotifyAdapter): Unsubscribe {
  spotify = adapter;
  return () => {
    sleepOff();
    spotify = null;
  };
}
