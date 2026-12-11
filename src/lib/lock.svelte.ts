// Intentional listening's lock as Nibify holds it (#7; the rules are in lib/lock.ts). Ported in spirit from
// nibify-old's lock.svelte.ts, where niben held the lock: here this computer does. Started once with the extension:
// it watches what plays (each song change, and a tick), and when something else starts on this computer while an
// album is locked, it puts the album back on at the song and the place it left. The record heard to its end lifts the
// lock; a lock for a while lifts when the time is up. In Free nothing is held, and a lock can't be lifted by switching
// to Free: that is refused, as a skip is. Before that, every play started on this computer is asked first
// (adapter.guardPlays): one that would leave the locked record doesn't start at all, even when this computer only
// steers another one (Spotify Connect). Watching is the fallback, and it lets another device's changes be.
import { isOn, lockKind, lockSeconds, msFrom, readLock, step, writeLock, hold, denyText, type Lock, type LockChoice, type Minutes, type Seen } from './lock';
import { settings, type ListenMode } from './settings.svelte';
import type { PlayRequest, SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

export const locks = $state({
  mode: settings.startMode as ListenMode,
  lock: null as Lock | null,
  /** Date.now(), ticking while a lock is on (what the chip counts down from) */
  now: Date.now(),
  /** goes up on every refusal: the lock chip shakes */
  shake: 0,
  /** what the lock just did or refused, said for a moment */
  said: '',
  /** the start question (nibify-old's StartSheet, its lock half): in Intentional, an album started with no lock on */
  ask: null as { uri: string; name: string } | null,
});
/** the album last asked about (asked once per album started; switching to Intentional asks again) */
let asked: string | null = null;

let spotify: SpotifyAdapter | null = null;
/** the locked record's songs, in order (asked of Spotify once per lock) */
let songs: { uri: string; ms: number }[] = [];
let last: Seen | null = null;
/** a correction on its way: the moves it makes aren't judged */
let busy = false;
/** the lock's own plays on their way: let through its guard */
let own = 0;
/** plays the record itself, past the guard */
function playRecord(s: SpotifyAdapter, uri: string, from?: string): Promise<void> {
  own++;
  return s.playAlbum(uri, from).finally(() => own--);
}

/** Asked before every play started on this computer: with a lock on, only the record plays. A song of the record
 *  started from elsewhere (its artist's page, search) plays from the record instead; anything else is refused. */
function allow(play: PlayRequest): boolean {
  const s = spotify;
  const lock = locks.lock;
  if (!s || own || locks.mode !== 'intentional' || !isLocked() || !lock?.uri) return true;
  if (play.contextUri === lock.uri) return true;
  if (play.songUri && songs.some((t) => t.uri === play.songUri)) {
    busy = true;
    void playRecord(s, lock.uri, play.songUri)
      .catch(() => {})
      .finally(() => setTimeout(() => (busy = false), SETTLE_MS));
    return false;
  }
  deny();
  return false;
}
let saidTimer: ReturnType<typeof setTimeout> | undefined;
/** after putting the record back, how long Spotify gets to say so */
const SETTLE_MS = 1500;

const say = (text: string) => {
  locks.said = text;
  clearTimeout(saidTimer);
  saidTimer = setTimeout(() => (locks.said = ''), 4000);
};

function set(lock: Lock | null): void {
  locks.lock = lock;
  locks.now = Date.now();
  writeLock(localStorage, lock);
  if (!lock) {
    songs = [];
    last = null;
  }
}

/** Is a lock on right now? */
export const isLocked = (): boolean => isOn(locks.lock, Date.now());

/** A skip or a switch the lock refuses: the chip shakes and says why. */
export function deny(): void {
  locks.shake++;
  say(denyText(locks.lock));
}

/** Intentional or Free. Free isn't taken while a lock holds. Returns whether it changed. */
export function setMode(mode: ListenMode): boolean {
  if (mode === locks.mode) return true;
  if (mode === 'free' && isLocked()) {
    deny();
    return false;
  }
  locks.mode = mode;
  asked = null;
  if (mode === 'free') locks.ask = null;
  else check();
  return true;
}

/** "Not now": the question goes until another album starts. */
export const notNow = (): void => void (locks.ask = null);

async function songsOf(uri: string): Promise<{ uri: string; ms: number }[]> {
  const album = await spotify!.album(uri);
  return [...album.songs].sort((a, b) => a.disc - b.disc || a.n - b.n).map((t) => ({ uri: t.uri, ms: t.durationMs }));
}

/** Locks the album playing now: to its end ('album'), or for `mins` ('time'). Only in Intentional, only an album. */
export async function lockNow(choice: Exclude<LockChoice, 'off'>, mins: Minutes = 30): Promise<boolean> {
  const s = spotify;
  if (!s || locks.mode !== 'intentional' || isLocked()) return false;
  const now = s.nowPlaying();
  const t = now.track;
  if (!t || now.contextUri !== t.album.uri) return false;
  const list = await songsOf(t.album.uri).catch(() => null);
  if (!list?.length) return false;
  const left = msFrom(list, t.uri) - Math.min(now.positionMs, t.durationMs);
  const seconds = lockSeconds({ lock: choice, mins }, 'album', left);
  songs = list;
  locks.ask = null;
  last = { uri: t.uri, positionMs: now.positionMs, durationMs: t.durationMs };
  set({ endsAt: Date.now() + seconds * 1000, kind: lockKind(choice, 'album')!, uri: t.album.uri });
  say(choice === 'time' ? `${t.album.name}. Locked for ${mins} min.` : `${t.album.name}. Locked to the end.`);
  return true;
}

function over(): void {
  const s = spotify!;
  set(null);
  if (!s.nowPlaying().paused) s.togglePlay();
  say('The record is over. The lock is off.');
}

/** Next or previous with a lock on, kept inside the record; false when no lock holds (Spotify's own then). */
export function lockedStep(dir: 'next' | 'previous'): boolean {
  const s = spotify;
  const lock = locks.lock;
  if (!s || !isLocked() || !lock?.uri || !songs.length) return false;
  const now = s.nowPlaying();
  const to = step(
    songs.map((t) => t.uri),
    now.track?.uri ?? null,
    now.positionMs,
    dir,
  );
  if (to.do === 'restart') s.seek(0);
  else if (to.do === 'end') over();
  else {
    busy = true;
    void playRecord(s, lock.uri, to.uri)
      .catch(() => {})
      .finally(() => (busy = false));
  }
  return true;
}

/** Look at what plays, and hold to the lock. */
function check(): void {
  const s = spotify;
  if (!s) return;
  locks.now = Date.now();
  const lock = locks.lock;
  if (lock && lock.endsAt <= locks.now) {
    set(null);
    if (lock.kind === 'time') say('Time is up. The lock is off, the record keeps playing.');
    return;
  }
  if (locks.mode !== 'intentional') return;
  const now = s.nowPlaying();
  if (!lock) {
    // the start question: an album, started here, from the album itself
    const t = now.track;
    // (wherever it sounds: this computer may be steering another one)
    const album = t && now.contextUri === t.album.uri && t.album.uri.startsWith('spotify:album:') ? t.album : null;
    if (locks.ask && locks.ask.uri !== album?.uri) locks.ask = null;
    if (album && album.uri !== asked) {
      asked = album.uri;
      locks.ask = { uri: album.uri, name: album.name };
    }
    return;
  }
  if (!lock.uri || !songs.length || busy) return;
  const uris = songs.map((t) => t.uri);
  const h = hold(uris, { uri: now.track?.uri ?? null, here: s.playingHere() }, last);
  if (h.do === 'none') {
    if (now.track && uris.includes(now.track.uri)) last = { uri: now.track.uri, positionMs: now.positionMs, durationMs: now.track.durationMs };
    return;
  }
  if (h.do === 'end') return over();
  busy = true;
  locks.shake++;
  say(denyText(lock));
  void playRecord(s, lock.uri, h.uri)
    .then(() => h.ms > 0 && s.seek(h.ms))
    .catch(() => {})
    // (Spotify can tell of the old song for a moment after: judged again only once it has caught up)
    .finally(() => setTimeout(() => (busy = false), SETTLE_MS));
}

/** Starts holding to locks (once, with the extension). A lock kept from before a restart holds again. */
export function startLocks(s: SpotifyAdapter, { tickMs = 1000 } = {}): Unsubscribe {
  spotify = s;
  locks.mode = settings.startMode;
  const kept = readLock(localStorage);
  if (isOn(kept, Date.now()) && kept.uri) {
    locks.lock = kept;
    locks.mode = 'intentional';
    void songsOf(kept.uri).then(
      (list) => spotify === s && (songs = list),
      () => {},
    );
  } else if (kept) set(null);
  const offSong = s.onSongChange(() => check());
  const offGuard = s.guardPlays(allow);
  const tick = setInterval(check, tickMs);
  return () => {
    offSong();
    offGuard();
    clearInterval(tick);
    clearTimeout(saidTimer);
    if (spotify === s) spotify = null;
    locks.lock = null;
    locks.mode = settings.startMode;
    locks.shake = 0;
    locks.said = '';
    locks.ask = null;
    asked = null;
    songs = [];
    last = null;
    busy = false;
  };
}

/** What the lock sees, for the owner to paste back when it seems to do nothing (Option-click on the chip). */
export function lockReport(): string {
  const s = spotify;
  const now = s?.nowPlaying();
  return JSON.stringify(
    {
      nibify: 'lock report',
      started: !!s,
      spotify: s?.version() ?? '?',
      mode: locks.mode,
      lock: locks.lock,
      locked: isLocked(),
      ask: locks.ask?.uri ?? null,
      asked,
      songs: songs.length,
      playingHere: s ? s.playingHere() : null,
      track: now?.track ? { uri: now.track.uri, album: now.track.album.uri } : null,
      contextUri: now?.contextUri ?? null,
      fromAlbum: !!now?.track && now.contextUri === now.track.album.uri,
      spotifySays: s?.playReport() ?? null,
    },
    null,
    1,
  );
}
