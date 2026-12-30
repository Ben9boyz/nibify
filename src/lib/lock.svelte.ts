// Intentional listening's lock as Nibify holds it (#7; the rules are in lib/lock.ts). Ported in spirit from
// nibify-old's lock.svelte.ts, where niben held the lock: here this computer does. Started once with the extension:
// it watches what plays (each song change, and a tick), and when something else starts on this computer while an
// album is locked, it puts the album back on at the song and the place it left. The record heard to its end lifts the
// lock; a lock for a while lifts when the time is up. In Free nothing is held, and a lock can't be lifted by switching
// to Free: that is refused, as a skip is. Before that, every play started on this computer is asked first
// (adapter.guardPlays): one that would leave the locked record doesn't start at all, even when this computer only
// steers another one (Spotify Connect). Watching is the fallback, and it lets another device's changes be.
import { every } from './beat';
import { roomReport } from './room.svelte';
import { allBegun, DEFAULTS, MINUTES, canSkip, isOn, reached, seen, videoOf, lockKind, lockSeconds, msFrom, readLock, step, writeLock, hold, denyText, type Lock, type LockChoice, type Minutes, type Seen, type Source, type StartChoice } from './lock';
import { settings, type ListenMode } from './settings.svelte';
import { mount, unmount } from 'svelte';
import StartSheet from '../parts/StartSheet.svelte';
import type { MenuEntry } from '../parts/Menu.svelte';
import type { Album, NowPlaying, PlayRequest, SkipKind, SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';
import { tryTo } from './say';
import { setWay } from './playRecord';

// What can be locked: an album, and a playlist too when Settings → Player says so (a playlist's lock is a "CD":
// it holds for the playlist's length, at most MAX_LOCK_S, as nibify-old's did).
const sourceOf = (uri: string): Source => (uri.startsWith('spotify:playlist:') ? 'playlist' : 'album');
export const lockable = (uri: string | null | undefined): uri is string =>
  !!uri && (uri.startsWith('spotify:album:') || (settings.lockPlaylists && uri.startsWith('spotify:playlist:')));
/** the record playing now that can be locked: an album played from itself, or a playlist (null: none) */
export function lockableNow(now: NowPlaying): string | null {
  const ctx = now.contextUri;
  if (!now.track || !lockable(ctx)) return null;
  return sourceOf(ctx) === 'playlist' || ctx === now.track.album.uri ? ctx : null;
}
const recordOf = (s: SpotifyAdapter, uri: string): Promise<Album> => (sourceOf(uri) === 'playlist' ? s.playlist(uri) : s.album(uri));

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
  ask: null as { uri: string; name: string; source: Source } | null,
  /** the pop-up start question (Settings → Lock is asked → As you press play): 'start' before the album plays,
   *  'lock' (its lock half alone) when it started without asking */
  sheet: null as Sheet | null,
});

export interface Sheet {
  mode: 'start' | 'lock';
  uri: string;
  /** an album, or a playlist */
  source: Source;
  /** the song it starts at (null: the first) */
  songUri: string | null;
  name: string;
  byline: string;
  image: string | null;
  songs: number;
  totalMs: number;
  choice: StartChoice;
  /** the choice is the one made last time (else the defaults) */
  remembered: boolean;
}

const CHOICE_KEY = 'nibify:start-choice';
function lastChoice(): { choice: StartChoice; remembered: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null') as Partial<StartChoice> | null;
    if (v && ['inorder', 'shuffle'].includes(v.order!) && ['off', 'album', 'time'].includes(v.lock!) && [15, 30, 45, 60].includes(v.mins!))
      return { choice: { ...(v as StartChoice), skip: v.skip === true }, remembered: true };
  } catch {
    // (a broken one: the defaults)
  }
  return { choice: { ...DEFAULTS.album }, remembered: false };
}
/** the album last asked about (asked once per album started; switching to Intentional asks again) */
let asked: string | null = null;
/** the record being left for one started from the pop-up: Spotify says it's playing for a moment more, and it isn't asked about */
let leaving: string | null = null;

let spotify: SpotifyAdapter | null = null;
/** the locked record's songs, in order (asked of Spotify once per lock) */
let songs: { uri: string; ms: number; name: string }[] = [];
/** what Spotify told of the record's songs' music videos (song uri → its video's id or uri) */
let videoLinks = new Map<string, string>();
let last: Seen | null = null;
/** the locked record's songs that have played since it was locked: shuffled, it's over when all of them have */
let begun = new Set<string>();
/** a correction on its way: the moves it makes aren't judged */
let busy = false;
/** the lock's last moves of the music, and what it saw then (for the lock report) */
let moves: unknown[] = [];
const noteMove = (m: Record<string, unknown>) => (moves = [...moves, { at: new Date().toISOString().slice(11, 19), ...m }].slice(-4));
/** the lock's own plays on their way: let through its guard */
let own = 0;
/** plays the record itself, past the guard */
function playRecord(s: SpotifyAdapter, uri: string, from?: string): Promise<void> {
  own++;
  return s.playAlbum(uri, from).finally(() => own--);
}
function shuffleRecord(s: SpotifyAdapter, uri: string): Promise<void> {
  own++;
  return s.playShuffled(uri).finally(() => own--);
}

/** Asked before every play started on this computer: with a lock on, only the record plays. A song of the record
 *  started from elsewhere (its artist's page, search) plays from the record instead; anything else is refused. */
function allow(play: PlayRequest): boolean {
  const s = spotify;
  const lock = locks.lock;
  if (!s || own || locks.mode !== 'intentional') return true;
  // no lock on, and the pop-up asked for: a whole album (its play button, no song pressed) asks first, and plays once
  // answered; a song pressed plays at once, and is asked about as it does (`check`)
  if (!isLocked() && settings.lockAsk === 'popup' && lockable(play.contextUri)) {
    if (play.songUri) return true;
    void openSheet('start', play.contextUri, null);
    return false;
  }
  if (!isLocked() || !lock?.uri) return true;
  // (the record itself, from another of its songs, is a skip: refused when skipping isn't allowed)
  if (play.contextUri === lock.uri) {
    if (lock.skip !== false || !play.songUri) return true;
    deny();
    return false;
  }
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
  // (only while Spotify is open: a reload of its page keeps it, quitting the app lifts it, as the owner wants)
  writeLock(sessionStorage, lock);
  if (!lock) {
    songs = [];
    videoLinks = new Map();
    last = null;
    begun = new Set();
  }
}

/** Is a lock on right now? */
export const isLocked = (): boolean => isOn(locks.lock, Date.now());

/** A skip or a switch the lock refuses: the chip shakes and says why. */
export function deny(): void {
  locks.shake++;
  say(denyText(locks.lock));
}

/** Intentional or Free. Free isn't taken while a lock holds. Returns whether it changed. `keepSheet`: said in the pop-up
 *  itself, which stays open. `quiet`: the record playing already isn't asked about, only the next (the bar's button). */
export function setMode(mode: ListenMode, keepSheet = false, quiet = false): boolean {
  if (mode === locks.mode) return true;
  if (mode === 'free' && isLocked()) {
    deny();
    return false;
  }
  locks.mode = mode;
  asked = quiet && spotify ? lockableNow(spotify.nowPlaying()) : null;
  if (mode === 'free') {
    locks.ask = null;
    if (!keepSheet) locks.sheet = null;
  } else if (!keepSheet) check();
  return true;
}

/** "Not now": the question goes until another album starts. */
export const notNow = (): void => void (locks.ask = null);

const songsIn = (record: Album): { uri: string; ms: number; name: string }[] =>
  [...record.songs].sort((a, b) => a.disc - b.disc || a.n - b.n).map((t) => ({ uri: t.uri, ms: t.durationMs, name: t.name }));
const songsOf = async (uri: string): Promise<{ uri: string; ms: number; name: string }[]> => songsIn(await recordOf(spotify!, uri));

/** Locks the album (or playlist, when allowed) playing now: to its end ('album'), or for `mins` ('time'). Only in
 *  Intentional. */
export async function lockNow(choice: Exclude<LockChoice, 'off'>, mins: Minutes = 30): Promise<boolean> {
  const s = spotify;
  if (!s || locks.mode !== 'intentional' || isLocked()) return false;
  const now = s.nowPlaying();
  const t = now.track;
  const uri = lockableNow(now);
  if (!t || !uri) return false;
  return lockAlbum(uri, { uri: t.uri, positionMs: now.positionMs, durationMs: t.durationMs, seenAt: Date.now(), playing: !now.paused }, choice, mins, lastChoice().choice.skip);
}

/** The lock's menu, as the sidebar's lock chip and the bottom bar's lock (#17) open it: the record playing, whole or for
 *  a while (no "No lock": the question is what to lock, nibify-old's fix); while the lock is asked after it starts,
 *  titled with the question and ending in Not now. `failed` hears what to say when Spotify gives no songs. */
export function lockMenu(fromAlbum: boolean, { asking = false, failed, locked = () => {} }: { asking?: boolean; failed: (text: string) => void; locked?: () => void }): { title: string; empty: string; entries: MenuEntry[] } {
  const lockIt = (choice: 'album' | 'time', mins?: Minutes) => () => void lockNow(choice, mins).then((ok) => (ok ? locked() : failed("Spotify didn't give the album's songs. Try again.")));
  const ask = asking ? locks.ask : null;
  return {
    title: ask ? `Lock ${ask.name}?` : 'Lock this record',
    empty: settings.lockPlaylists ? 'Play an album or a playlist, then lock it.' : 'Play an album, then lock it.',
    entries: fromAlbum
      ? [
          { label: ask?.source === 'playlist' ? 'The whole playlist' : 'The whole record', icon: 'lock', run: lockIt('album') },
          ...MINUTES.map((m, i) => ({ label: `For ${m} min`, separated: i === 0, run: lockIt('time', m) })),
          ...(ask ? [{ label: 'Not now', separated: true, run: notNow }] : []),
        ]
      : [],
  };
}

/** what the extension does once a lock is on (it opens the full-screen player, as Settings says) */
let onLocked: () => void = () => {};
export const whenLocked = (cb: () => void): void => void (onLocked = cb);

/** May you skip and seek now (no lock on, or one that allows it)? */
export const maySkip = (): boolean => canSkip(locks.lock, Date.now());

async function lockAlbum(uri: string, at: Seen | null, choice: Exclude<LockChoice, 'off'>, mins: Minutes, skip: boolean): Promise<boolean> {
  const s = spotify;
  const record = s ? await recordOf(s, uri).catch(() => null) : null;
  const list = record ? songsIn(record) : null;
  if (!s || !record || !list?.length || isLocked()) return false;
  const name = record.name;
  const source = sourceOf(uri);
  // (shuffled, its songs come in no order we know: the whole of it is what's left)
  const left = s.nowPlaying().shuffle ? msFrom(list) : msFrom(list, at?.uri) - (at ? Math.min(at.positionMs, at.durationMs) : 0);
  const seconds = lockSeconds({ lock: choice, mins }, source, left);
  songs = list;
  locks.ask = null;
  last = at ?? { uri: list[0]!.uri, positionMs: 0, durationMs: list[0]!.ms };
  begun = new Set([last.uri]);
  const from = Date.now();
  set({ from, endsAt: from + seconds * 1000, kind: lockKind(choice, source)!, uri, skip });
  say(choice === 'time' ? `${name}. Locked for ${mins} min.` : `${name}. Locked to the end.`);
  onLocked();
  return true;
}

let shuffled = { uri: '', at: 0 };
/** Shuffle was pressed for this record: asked how to hear it, the pop-up starts at Shuffle (it said "In order", and
 *  turned shuffle off again). */
export const wantsShuffle = (uri: string): void => void (shuffled = { uri, at: Date.now() });

/** Opens the pop-up start question for an album (its details asked of Spotify first). */
async function openSheet(mode: Sheet['mode'], uri: string, songUri: string | null): Promise<void> {
  const s = spotify;
  if (!s) return;
  // (none once the record is locked, and the lock half never over another question: a look at what plays, taken
  // while Spotify was still changing over to the record just started and locked, asked about it again afterwards)
  const late = () => isLocked() || (mode === 'lock' && (!!locks.sheet || lockableNow(s.nowPlaying()) !== uri));
  if (late()) return;
  const album = await recordOf(s, uri).catch(() => null);
  if (spotify !== s || late()) return;
  if (!album) {
    // (nothing to ask with, and the play was held back for the question: it just plays, not nothing at all)
    if (mode !== 'start') return;
    asked = uri;
    return tryTo('play that', playRecord(s, uri, songUri ?? undefined));
  }
  const { choice: usual, remembered } = lastChoice();
  const byShuffle = mode === 'start' && shuffled.uri === uri && Date.now() - shuffled.at < 5000;
  const choice = byShuffle ? { ...usual, order: 'shuffle' as const } : usual;
  shuffled = { uri: '', at: 0 };
  locks.ask = null;
  locks.sheet = {
    mode,
    uri,
    source: sourceOf(uri),
    // (Shuffle began at any song: not one that was asked for)
    songUri: byShuffle ? null : songUri,
    name: album.name,
    byline: album.artists.map((a) => a.name).join(', '),
    image: album.coverUrl,
    songs: album.songs.length,
    totalMs: album.songs.reduce((sum, t) => sum + t.durationMs, 0),
    choice: mode === 'lock' && choice.lock === 'off' ? { ...choice, lock: 'album' } : choice,
    remembered,
  };
}

/** The lock dialog (the pop-up's lock half) for the record playing, as the bottom bar's lock opens it, in Free too.
 *  False when nothing playing can be locked. */
export function askToLock(): boolean {
  const s = spotify;
  const now = s?.nowPlaying();
  const uri = now ? lockableNow(now) : null;
  if (!uri || isLocked()) return false;
  void openSheet('lock', uri, now!.track!.uri);
  return true;
}

/** "Not now": the question goes; nothing plays (a 'lock' one: the record goes on, unlocked). */
export const closeSheet = (): void => void (locks.sheet = null);

/** Start (or Lock it): plays the album as chosen, from its song, and locks it as chosen. The choice is remembered. */
export async function goSheet(): Promise<void> {
  const s = spotify;
  const sh = locks.sheet;
  if (!s || !sh) return;
  locks.sheet = null;
  // (Intentional turned off in the pop-up itself: it just plays. A lock asked for from the bottom bar is another matter)
  const free = locks.mode === 'free';
  const justPlay = sh.mode === 'start' && free;
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(sh.choice));
  } catch {
    // (no storage: the defaults next time)
  }
  const { order, lock, mins } = sh.choice;
  if (sh.mode === 'start') {
    const from = lockableNow(s.nowPlaying());
    leaving = from === sh.uri ? null : from;
    asked = sh.uri;
    await tryTo('play that', order === 'shuffle' && !sh.songUri ? shuffleRecord(s, sh.uri) : playRecord(s, sh.uri, sh.songUri ?? undefined));
    // (once it plays: Spotify keeps Shuffle for each record, and before that it's the last one's)
    if (order !== 'shuffle' || sh.songUri) void setWay(s, sh.uri, order === 'shuffle' ? 'on' : 'off');
  }
  if (lock === 'off' || justPlay) return;
  // (asked in Free, from the bottom bar: a lock holds only in Intentional, so it switches there, without asking again
  // about the record it locks; and back to Free when the lock doesn't take)
  if (free) {
    asked = sh.uri;
    locks.mode = 'intentional';
  }
  const now = s.nowPlaying();
  const at = now.track && now.contextUri === sh.uri ? { uri: now.track.uri, positionMs: now.positionMs, durationMs: now.track.durationMs, seenAt: Date.now(), playing: !now.paused } : null;
  const ok = await lockAlbum(sh.uri, at, lock, mins, sh.choice.skip);
  if (!ok && free) locks.mode = 'free';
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
  if (lock.skip === false) {
    deny();
    return true;
  }
  const now = s.nowPlaying();
  // (shuffled: Spotify's own next and previous, which stay inside it; the lock still holds to it, and it's over when
  // every song has had its turn)
  if (now.shuffle) {
    if (dir === 'previous' || !allBegun(songs.map((t) => t.uri), begun, now.track?.uri)) return false;
    over();
    return true;
  }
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
    // the start question: an album, started here, from the album itself (or a playlist, when allowed)
    const t = now.track;
    // (wherever it sounds: this computer may be steering another one)
    const uri = lockableNow(now);
    if (locks.ask && locks.ask.uri !== uri) locks.ask = null;
    if (uri && uri === leaving) return;
    leaving = null;
    // (found standing still, as Spotify opens: asked about once it plays)
    if (t && uri && uri !== asked && !(settings.lockAsk === 'popup' && now.paused)) {
      asked = uri;
      const source = sourceOf(uri);
      // (already playing, from whichever of its songs: the lock half alone, the record playing on)
      if (settings.lockAsk === 'popup') {
        void openSheet('lock', uri, t.uri);
      } else if (source === 'album') locks.ask = { uri, name: t.album.name, source };
      else
        void s.playlist(uri).then(
          (p) => {
            if (asked === uri && !locks.lock && locks.mode === 'intentional' && lockableNow(s.nowPlaying()) === uri) locks.ask = { uri, name: p.name, source };
          },
          () => {},
        );
    }
    return;
  }
  if (!lock.uri || !songs.length || busy) return;
  const uris = songs.map((t) => t.uri);
  if (now.track?.videoLink && uris.includes(now.track.uri)) videoLinks.set(now.track.uri, now.track.videoLink);
  // (a song's music video, Spotify's "Switch to video", is that song: the lock holds to it as the song)
  const video = now.track ? videoOf(songs, now.track, videoLinks) : null;
  const song = video ?? now.track?.uri ?? null;
  const h = hold(uris, { uri: song, here: s.playingHere(), positionMs: now.positionMs }, last, lock.skip !== false, locks.now, now.shuffle ? begun : null);
  if (h.do === 'none') {
    if (song && uris.includes(song)) begun.add(song);
    if (now.track && song && uris.includes(song)) last = seen(last, { uri: song, positionMs: now.positionMs, durationMs: now.track.durationMs, seenAt: locks.now, playing: !now.paused });
    return;
  }
  noteMove({ did: h, last, reachedMs: last ? reached(last, locks.now) : null, playing: { uri: now.track?.uri ?? null, positionMs: now.positionMs, durationMs: now.track?.durationMs ?? null, paused: now.paused } });
  if (h.do === 'end') return over();
  busy = true;
  locks.shake++;
  say(denyText(lock));
  void playRecord(s, lock.uri, h.uri)
    .then(() => {
      if (h.ms <= 0) return;
      own++;
      try {
        s.seek(h.ms);
      } finally {
        own--;
      }
    })
    .catch(() => {})
    // (Spotify can tell of the old song for a moment after: judged again only once it has caught up)
    .finally(() => setTimeout(() => (busy = false), SETTLE_MS));
}

/** Starts holding to locks (once, with the extension). A lock kept from before a restart holds again. */
export function startLocks(s: SpotifyAdapter, { tickMs = 1000 } = {}): Unsubscribe {
  spotify = s;
  locks.mode = settings.startMode;
  // (a lock kept by an older nibify on this computer, which outlived quitting: gone)
  writeLock(localStorage, null);
  const kept = readLock(sessionStorage);
  if (isOn(kept, Date.now()) && kept.uri) {
    locks.lock = kept;
    locks.mode = 'intentional';
    void songsOf(kept.uri).then(
      // (not over the songs of another record, locked since)
      (list) => void (spotify === s && locks.lock?.uri === kept.uri && (songs = list)),
      () => {},
    );
  } else if (kept) set(null);
  const offSong = s.onSongChange(() => check());
  const offGuard = s.guardPlays(allow);
  // with skipping not allowed, Spotify's own skips and seeks are refused too
  const offSkips = s.guardSkips((_kind: SkipKind) => {
    if (own || locks.mode !== 'intentional' || maySkip()) return true;
    noteMove({ refused: _kind, positionMs: s.nowPlaying().positionMs });
    deny();
    return false;
  });
  const tick = every(timed('locks', check), tickMs, { unseen: true });
  return () => {
    offSong();
    offGuard();
    offSkips();
    tick();
    clearTimeout(saidTimer);
    if (spotify === s) spotify = null;
    locks.lock = null;
    locks.mode = settings.startMode;
    locks.shake = 0;
    locks.said = '';
    locks.ask = null;
    locks.sheet = null;
    asked = null;
    songs = [];
    videoLinks = new Map();
    last = null;
    begun = new Set();
    busy = false;
    moves = [];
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
      firstSong: songs[0]?.uri ?? null,
      lastSong: songs.at(-1)?.uri ?? null,
      moves,
      lastSeen: last ? { ...last, agoMs: last.seenAt ? Date.now() - last.seenAt : null } : null,
      positionMs: now?.positionMs ?? null,
      durationMs: now?.track?.durationMs ?? null,
      repeat: now?.repeat ?? null,
      playingHere: s ? s.playingHere() : null,
      track: now?.track ? { uri: now.track.uri, album: now.track.album.uri, name: now.track.name, isVideo: !!now.track.isVideo, videoLink: now.track.videoLink ?? null } : null,
      videoOf: now?.track ? videoOf(songs, now.track, videoLinks) : null,
      videoLinks: Object.fromEntries(videoLinks),
      contextUri: now?.contextUri ?? null,
      fromAlbum: !!now?.track && now.contextUri === now.track.album.uri,
      spotifySays: s?.playReport() ?? null,
      room: roomReport(),
    },
    null,
    1,
  );
}

/** Puts the pop-up start question in the page (once, with the extension). */
export function startSheet(): Unsubscribe {
  const host = document.createElement('div');
  host.id = 'nibify-start';
  document.body.appendChild(host);
  const app = mount(StartSheet, { target: host });
  return () => {
    void unmount(app);
    host.remove();
  };
}
