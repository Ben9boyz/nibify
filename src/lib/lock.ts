// Intentional listening's locks (#7): the rules. Ported from nibify-old (src/renderer/src/lib/lock.ts), where the
// lock lived on niben. Here there is no niben: this computer keeps the lock (sessionStorage, nibify:lock: while Spotify is open; quitting it lifts the lock) and holds to it
// itself (lib/lock.svelte.ts), with the rules at the end of this file: what to do when the music leaves the locked
// album, and where next and previous go inside it. Changes made on another device (a phone) are let be, by design.
// The ported parts keep their words; niben's own (reconcile, spotify_play's seconds) are left out.

export type Order = 'inorder' | 'shuffle';
/** the lock question's choice, in the draft's words: no lock, the whole album, for a while */
export type LockChoice = 'off' | 'album' | 'time';
export type Minutes = 15 | 30 | 45 | 60;
export const MINUTES: readonly Minutes[] = [15, 30, 45, 60];
export interface StartChoice {
  order: Order;
  lock: LockChoice;
  mins: Minutes;
  /** while locked, skipping and seeking are allowed (inside the record); not, as nibify's locks were */
  skip: boolean;
}
export type Source = 'album' | 'playlist';

/** What the start question offers the first time (the draft's DEF). */
export const DEFAULTS: Record<Source, StartChoice> = {
  album: { order: 'inorder', lock: 'album', mins: 30, skip: false },
  playlist: { order: 'shuffle', lock: 'off', mins: 30, skip: false },
};

/** the longest a lock holds (niben's limit, kept: a lock can't be lifted, so it can't hold for ever) */
export const MAX_LOCK_S = 3 * 3600;
/** an album's lock outlasts the album by this much: it's lifted at the album's end anyway, and pauses are allowed */
const ALBUM_SLACK_S = 600;

/** How long a lock holds, in seconds. `totalMs`: what's left of the record (0: unknown). */
export function lockSeconds(c: Pick<StartChoice, 'lock' | 'mins'>, source: Source, totalMs: number): number {
  if (c.lock === 'off') return 0;
  if (c.lock === 'time') return Math.min(MAX_LOCK_S, c.mins * 60);
  if (totalMs <= 0) return MAX_LOCK_S;
  const s = Math.ceil(totalMs / 1000);
  // (a playlist's lock is never lifted early: it holds for exactly the CD)
  return Math.min(MAX_LOCK_S, source === 'album' ? s + ALBUM_SLACK_S : s);
}

/** What the lock chip's question starts on: a lock, always. Locking what plays with no lock would do nothing, so a
 *  last choice of no lock becomes the whole record (or CD). */
export function chipChoice(c: StartChoice): StartChoice {
  return c.lock === 'off' ? { ...c, lock: 'album' } : { ...c };
}

export type LockKind = 'record' | 'CD' | 'time';

export function lockKind(choice: LockChoice, source: Source): LockKind | null {
  if (choice === 'off') return null;
  if (choice === 'time') return 'time';
  return source === 'album' ? 'record' : 'CD';
}

/** A lock as this computer sees it. `endsAt`: Date.now() time it lets go at the latest. */
export interface Lock {
  endsAt: number;
  /** when it was put on (locks kept before this have none) */
  from?: number;
  kind: LockKind;
  /** what it locks: the album (null: nothing to hold to) */
  uri: string | null;
  /** skipping and seeking inside the record are allowed (not given: allowed, as locks kept before this were) */
  skip?: boolean;
}

/** May the record be skipped through or seeked in now? */
export const canSkip = (lock: Lock | null, now: number): boolean => !isOn(lock, now) || lock.skip !== false;

export const isOn = (lock: Lock | null, now: number): lock is Lock => !!lock && lock.endsAt > now;

/** how much of the lock is still to go, 1 to 0 (1 for one that doesn't say when it began) */
export function lockLeft(lock: Lock, now: number): number {
  const whole = lock.endsAt - (lock.from ?? now);
  return whole > 0 ? Math.min(1, Math.max(0, (lock.endsAt - now) / whole)) : 1;
}

export function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** the lock chip */
export function chipText(lock: Lock | null, now: number): string {
  if (!isOn(lock, now)) return 'No lock';
  return lock.kind === 'time' ? `Locked · ${mmss(lock.endsAt - now)}` : 'Locked to the end';
}

/** what a refused skip or switch says */
export function denyText(lock: Lock | null): string {
  const until = lock?.kind === 'record' ? 'the record ends' : lock?.kind === 'CD' ? 'the CD ends' : 'the time is up';
  // (a lock that lets you skip inside the record refuses only leaving it)
  if (lock?.skip === true) return `Locked. Nothing else plays until ${until}. You can still skip inside it and queue things.`;
  return `Locked. No skipping until ${until}. You can still queue things.`;
}

/** "You're locked in": how long it still holds */
export function heldText(lock: Lock, now: number): string {
  return lock.kind === 'time' ? `For another ${mmss(lock.endsAt - now)}.` : `Until the ${lock.kind} ends.`;
}

/** What the lock is doing, said when the bottom bar's lock is pressed while it holds: how long, and what it allows. */
export function lockStatus(lock: Lock, now: number): string {
  const how = lock.kind === 'time' ? `Locked for another ${mmss(lock.endsAt - now)}.` : `Locked until the ${lock.kind} ends.`;
  return lock.skip === true ? `${how} Nothing else plays. You can still skip inside it and queue things.` : `${how} No skipping. You can still queue things.`;
}

/** the note when a record is locked (none when it isn't) */
export function startedText(title: string, kind: LockKind | null, leftMs: number): string | null {
  if (!kind || !(leftMs > 0)) return null;
  return `${title}. ${kind === 'time' ? `Locked for ${Math.round(leftMs / 60_000)} min.` : 'Locked to the end.'}`;
}

/** How long the record plays from `trackUri` on (from its start without one): what a whole-record lock has to cover. */
export function msFrom(tracks: readonly { uri: string; ms: number }[], trackUri?: string): number {
  const at = trackUri ? tracks.findIndex((t) => t.uri === trackUri) : 0;
  return tracks.slice(Math.max(0, at)).reduce((sum, t) => sum + t.ms, 0);
}

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'nibify:lock';

export function readLock(store: Store): Lock | null {
  try {
    const v = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<Lock> | null;
    if (!v || typeof v.endsAt !== 'number' || !['record', 'CD', 'time'].includes(v.kind as string)) return null;
    return { endsAt: v.endsAt, ...(typeof v.from === 'number' ? { from: v.from } : {}), kind: v.kind as LockKind, uri: typeof v.uri === 'string' ? v.uri : null, ...(v.skip === false ? { skip: false } : {}) };
  } catch {
    return null;
  }
}

export function writeLock(store: Store, lock: Lock | null): void {
  try {
    if (lock) store.setItem(KEY, JSON.stringify(lock));
    else store.removeItem(KEY);
  } catch {
    // (no storage: a relaunch just won't know the lock)
  }
}

// ── holding to the lock, on this computer ──

/** A song of the locked record, as it was last seen playing. */
export interface Seen {
  uri: string;
  positionMs: number;
  durationMs: number;
  /** Date.now() when it was seen (not given: no time has passed since) */
  seenAt?: number;
  /** it was playing then, not paused (not given: paused, so it stays where it was seen) */
  playing?: boolean;
}

/** How far the song has got by `now`: where it was seen, plus the time since if it was playing. Spotify slows the
 *  lock's tick when its window is hidden (to once a minute), so the last look can be long before the song ends. */
export function reached(last: Seen, now: number): number {
  const since = last.playing && last.seenAt !== undefined ? Math.max(0, now - last.seenAt) : 0;
  return Math.min(last.durationMs, last.positionMs + since);
}

/** a song seen back at its start this soon after it was near its end is believed only after this long */
export const GLITCH_MS = 4000;

/** The song the lock last saw playing, after a new look (`look`: a song of the record, playing now). At a crossfade
 *  Spotify tells of the old song back at its start for a moment, before the next song: that look is let go, else
 *  the next song would seem a skip from the old one's start (the owner's loop: back to that song for ever). */
export function seen(last: Seen | null, look: Seen): Seen {
  if (!last || last.uri !== look.uri || !last.playing || look.seenAt === undefined || last.seenAt === undefined) return look;
  const was = reached(last, look.seenAt);
  const glitch = was >= last.durationMs - CROSSFADE_MS && look.positionMs < was - CROSSFADE_MS && look.seenAt - last.seenAt < GLITCH_MS;
  return glitch ? last : look;
}

/** A song as the music-video check sees it. */
export interface Named {
  uri: string;
  name: string;
  /** Spotify says it's a video */
  isVideo?: boolean;
}

/** a song's name without what's said after it ("(Official Video)", "- 2011 Remaster") */
export const bare = (name: string) =>
  name
    .toLowerCase()
    .replace(/[([][^)\]]*[)\]]/g, '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The song of the record a music video stands for (Spotify's "Switch to video"), or null: by Spotify's own link from
 *  a song to its video (`links`: song uri → what Spotify told of its video), else a video named as one song of it. */
export function videoOf(record: readonly Named[], playing: Named, links: ReadonlyMap<string, string>): string | null {
  if (record.some((t) => t.uri === playing.uri)) return null;
  const id = playing.uri.split(':').pop() ?? '';
  if (id) for (const [song, link] of links) if (link.includes(id) && record.some((t) => t.uri === song)) return song;
  if (!playing.isVideo) return null;
  const same = record.filter((t) => bare(t.name) === bare(playing.name));
  return same.length === 1 ? same[0]!.uri : null;
}

/** what playing now looks like to the lock */
export interface Playing {
  /** the song playing, null for none */
  uri: string | null;
  /** it plays on this computer (not a phone or a speaker) */
  here: boolean;
  /** how far into the song (not given: unknown) */
  positionMs?: number;
}

/** Has every song of a shuffled record had its turn, with `uri` now playing? */
export const allBegun = (songs: readonly string[], begun: ReadonlySet<string>, uri?: string | null): boolean => songs.every((u) => u === uri || begun.has(u));

/** what to do about it: nothing; go back into the record, at this song and place; or the record is over */
export type Hold = { do: 'none' } | { do: 'back'; uri: string; ms: number } | { do: 'end' };

/** the last song counts as heard to its end within this much of it */
export const END_MS = 5000;
/** the next song may start this much before the end of the one before: Spotify's crossfade (up to 12 s) */
export const CROSSFADE_MS = 15000;

/** The music moved: does the lock let it? `songs`: the locked record's songs, in order; `last`: the last of them seen
 *  playing. Anything that isn't the record, started on this computer, goes back to the record where it was; after
 *  the record's last song, heard to its end, the record is over; after another song heard to its end, the next one.
 *  With skipping not allowed (`skip` false), moving to another song of the record early goes back too. Another device is let be.
 *  Shuffled, given the songs `begun` under the lock: any song may follow any other, and the record is over once all of
 *  them have played, whichever comes last. */
export function hold(songs: readonly string[], playing: Playing, last: Seen | null, skip = true, now = last?.seenAt ?? 0, begun: ReadonlySet<string> | null = null): Hold {
  if (!songs.length) return { do: 'none' };
  const heard = !!last && reached(last, now) >= last.durationMs - END_MS;
  // the last song heard to its end, and the music has moved off it: the record is over, whatever comes next (repeat
  // starting the record again, the last song starting over, Spotify stopping, another device)
  const finale = heard && (begun ? allBegun(songs, begun, last.uri) : last.uri === songs[songs.length - 1]);
  const stillOnIt = playing.uri === last?.uri && (playing.positionMs ?? Infinity) >= last.positionMs;
  if (finale && !stillOnIt) return { do: 'end' };
  // a song heard to its end and Spotify back at the record's first song: only the record's end does that (repeat),
  // even when Spotify's last playable song isn't the last one the album lists
  if (!begun && heard && playing.here && playing.uri === songs[0] && songs.indexOf(last.uri) > 0) return { do: 'end' };
  if (!playing.here || !playing.uri) return { do: 'none' };
  if (songs.includes(playing.uri)) {
    // with skipping not allowed, another song of the record before this one was heard out is a skip: back to it
    // (the very next song, a crossfade early, is the record playing on: refused, it would loop back for ever)
    const fadedOn = !!last && (!!begun || playing.uri === songs[songs.indexOf(last.uri) + 1]) && reached(last, now) >= last.durationMs - CROSSFADE_MS;
    if (!skip && last && playing.uri !== last.uri && !heard && !fadedOn) return { do: 'back', uri: last.uri, ms: last.positionMs };
    return { do: 'none' };
  }
  // (a song heard to its end goes on to the next, else a queued stray would bring it back for ever)
  const next = !heard ? undefined : begun ? songs.find((u) => u !== last.uri && !begun.has(u)) : songs[songs.indexOf(last.uri) + 1];
  if (heard && songs.includes(last.uri)) return next ? { do: 'back', uri: next, ms: 0 } : { do: 'end' };
  return { do: 'back', uri: last?.uri ?? songs[0]!, ms: last?.positionMs ?? 0 };
}

/** where a step goes inside the locked record: play a song of it, start this one again, or the record is over */
export type Step = { do: 'play'; uri: string } | { do: 'restart' } | { do: 'end' };
/** previous starts the song again after this much of it (as Spotify's does) */
export const RESTART_AFTER_MS = 3000;

/** Next or previous, kept inside the record: next on its last song ends it; previous on its first, or a few seconds
 *  into a song, starts that song again. A song not on the record (just left it) steps from the record's start. */
export function step(songs: readonly string[], uri: string | null, positionMs: number, dir: 'next' | 'previous'): Step {
  const i = uri ? songs.indexOf(uri) : -1;
  if (dir === 'next') {
    if (i >= songs.length - 1) return { do: 'end' };
    return { do: 'play', uri: songs[i + 1]! };
  }
  if (i <= 0 || positionMs > RESTART_AFTER_MS) return i < 0 ? { do: 'play', uri: songs[0]! } : { do: 'restart' };
  return { do: 'play', uri: songs[i - 1]! };
}
