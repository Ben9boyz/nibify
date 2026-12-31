// The real adapter: the only file in Nibify that touches `Spicetify.*`.
import { bigViewUp, isExpanding } from '../lib/film';
import { filmed, isStill } from './filmed';
import { every } from '../lib/beat';
import { rememberPlaces } from '../lib/putBack';
import type { Album, Artist, ArtistInfo, Device, LibraryNode, Lyrics, NowPlaying, PlaylistRef, PopularSong, Queue, QueueEntry, RelatedArtist, Repeat, SkipKind, SpotifyAdapter, Track, Discography, Release } from './adapter';
import { coverHttps } from '../lib/imageUrl';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const Spicetify: any;
/** where Spotify's own playlist menu is drawn, one at a time (libraryMenu) */
let menuHost: HTMLElement | null = null;
let menuRoot: { unmount(): void } | null = null;
/** Spotify's own drag handler, kept once asked for (dragLibraryItem) */
let dragHandler: ((e: DragEvent, uris?: string[], label?: string) => void) | null = null;

/** What's asked of Spotify, and what for: checked for the Report, since an update can take any of it away. */
const NEEDS: [string, string][] = [
  ['addToQueue', 'adding to the queue'],
  ['removeFromQueue', 'taking out of the queue, its Undo'],
  ['Platform.PlayerAPI.reorderQueue', 'Play next, moving songs in the queue'],
  ['Platform.PlayerAPI.play', 'playing records, the lock'],
  ['Platform.PlayerAPI.skipToNext', 'the lock on skipping'],
  ['Platform.PlaylistAPI.getContents', 'opening playlists'],
  ['Platform.PlaylistAPI.add', 'songs into playlists'],
  ['Platform.PlaylistAPI.move', 'moving songs in a playlist'],
  ['Platform.PlaylistAPI.remove', 'songs out of playlists, and Undo of songs put in'],
  ['Platform.RootlistAPI.getContents', 'the library'],
  ['Platform.RootlistAPI.move', 'Tidy up, library folders and their Undo'],
  ['Platform.RootlistAPI.createPlaylist', 'new playlists'],
  ['Platform.LibraryAPI.getContents', 'the 2D view'],
  ['Platform.LibraryAPI.getTracks', 'Liked Songs into the queue'],
  ['Platform.LibraryAPI.contains', 'liked songs'],
  ['Platform.LibraryAPI.add', 'liking songs'],
  ['Platform.History.push', 'opening pages'],
  ['GraphQL.Request', 'home, albums and discographies'],
  ['ReactHook.DragHandler', "Spotify's own drags (nibify's work without)"],
  ['ReactDOM.createPortal', 'the places shown while dragging'],
  ['LocalStorage.get', 'remembering settings'],
];

const REPEATS: Repeat[] = ['off', 'context', 'track'];

/** True once the parts of Spicetify the adapter needs have loaded. */
export function spicetifyReady(): boolean {
  const s = (globalThis as any).Spicetify;
  return !!(s?.Player?.addEventListener && s.Platform?.History);
}

/** When an album came out and on which label, where Spotify says: no more of the date than it knows. */
function outOf(date: unknown, precision: string, label: unknown): { date?: string; label?: string } {
  const known = /^\d{4}/.test(String(date ?? '')) ? String(date).slice(0, { year: 4, month: 7 }[precision.toLowerCase()] ?? 10) : '';
  return { ...(known ? { date: known } : {}), ...(typeof label === 'string' && label ? { label } : {}) };
}
/** (Spotify hands covers over as spotify: addresses; src/lib/imageUrl.ts gives their https form) */
export { coverHttps };
/** Do these songs to come follow one another as they do in the record? Told by the first five; no when there are too few. */
export function inItsOrder(coming: readonly string[], order: readonly string[]): boolean {
  const next = coming.slice(0, 5);
  if (next.length < 4) return false;
  const at = order.indexOf(next[0]!);
  return at >= 0 && next.every((u, i) => order[at + i] === u);
}
/** An artist's most played songs, as their own page's Popular has them (queryArtistOverview). */
export function popularOf(a: any): PopularSong[] {
  return (a?.discography?.topTracks?.items ?? [])
    .map((i: any) => i?.track ?? i)
    .filter((t: any) => t?.uri && t.name)
    .map((t: any): PopularSong => {
      const album = t.albumOfTrack ?? t.album;
      return {
        uri: t.uri,
        name: t.name,
        artists: (t.artists?.items ?? []).map((r: any) => ({ name: r?.profile?.name ?? '', uri: r?.uri ?? '' })),
        albumUri: album?.uri ?? '',
        coverUrl: coverHttps(biggest(album?.coverArt?.sources)),
        durationMs: t.duration?.totalMilliseconds ?? 0,
        plays: Number(t.playcount) || null,
      };
    });
}
/** Their popular releases that are albums: they come the most listened to first. Among the albums alone, if Spotify
 *  tells those apart. */
export function topAlbumsOf(a: any): string[] {
  const d = a?.discography;
  const all = [...(d?.popularReleasesAlbums?.items ?? []), ...(d?.popularReleases?.items ?? [])].map((i: any) => i?.releases?.items?.[0] ?? i);
  const uris = all.filter((r) => r?.type === 'ALBUM').map((r) => r.uri ?? (r.id ? `spotify:album:${r.id}` : ''));
  return [...new Set<string>(uris.filter(Boolean))];
}
/** Those their listeners like too, as their own page's "Fans also like" has them. */
export function relatedOf(a: any): RelatedArtist[] {
  return (a?.relatedContent?.relatedArtists?.items ?? [])
    .filter((r: any) => r?.uri && r.profile?.name)
    .map((r: any) => ({ uri: r.uri, name: r.profile.name, imageUrl: coverHttps(biggest(r.visuals?.avatarImage?.sources)) }));
}
/** The largest of a picture's copies: by how wide each is said to be, else by its name, else the first. */
const SIZES = ['small', 'standard', 'large', 'xlarge'];
export function biggest(sources: readonly any[] | null | undefined): string | null {
  const wide = (s: any) => s?.width ?? s?.maxWidth ?? SIZES.indexOf(s?.label) + 1;
  return [...(sources ?? [])].sort((x, y) => wide(y) - wide(x))[0]?.url ?? null;
}

function toTrack(item: any): Track | null {
  if (!item?.uri) return null;
  const meta = item.metadata ?? {};
  const coverUrl = coverHttps(meta.image_xlarge_url ?? meta.image_large_url ?? meta.image_url ?? item.album?.images?.[0]?.url);
  return {
    uri: item.uri,
    name: item.name ?? meta.title ?? '',
    artists: item.artists?.length
      ? item.artists.map((a: any) => ({ name: a.name, uri: a.uri }))
      : meta.artist_name
        ? [{ name: meta.artist_name, uri: meta.artist_uri ?? '' }]
        : [],
    album: { name: item.album?.name ?? meta.album_title ?? '', uri: item.album?.uri ?? meta.album_uri ?? '' },
    durationMs: item.duration?.milliseconds ?? (Number(meta.duration) || 0),
    coverUrl,
    ...(isStill(coverUrl) || String(item.mediaType ?? meta['media.type'] ?? '').toLowerCase().includes('video') ? { isVideo: true } : {}),
    ...(meta['canvas.url'] ? { hasCanvas: true as const } : {}),
    ...(/^https:.*\.mp4/.test(meta['canvas.url'] ?? '') ? { canvasUrl: meta['canvas.url'] } : {}),
    ...(meta.associated_video_id || meta.video_association ? { videoLink: `${meta.associated_video_id ?? ''} ${meta.video_association ?? ''}`.trim() } : {}),
  };
}

/** A song whose length the metadata left out gets the player's. */
function withLength(track: Track | null, length: () => number): Track | null {
  return track && !track.durationMs ? { ...track, durationMs: length() } : track;
}

/** Spotify's queue (Spicetify.Queue.nextTracks): entries are `{ contextTrack, provider }` or, in some versions,
 *  flat `{ uri, uid, metadata, provider }`. 'queue' is what the listener queued; the rest comes from the context.
 *  The delimiter that marks the end of the context is left out. */
export function readQueue(nextTracks: any[] | undefined): Queue {
  const queued: QueueEntry[] = [];
  const nextFrom: QueueEntry[] = [];
  for (const e of nextTracks ?? []) {
    const t = e?.contextTrack ?? e;
    if (!t?.uri || !t.uid || t.uri === 'spotify:delimiter' || e.removed?.length) continue;
    const track = toTrack({ uri: t.uri, metadata: t.metadata });
    if (!track) continue;
    (e.provider === 'queue' ? queued : nextFrom).push({ uid: t.uid, track });
  }
  return { queued, nextFrom };
}

// isPlaying() and friends throw until the player has its first state.
function safe<T>(read: () => T, fallback: T): T {
  try {
    return read() ?? fallback;
  } catch {
    return fallback;
  }
}

/** When a playlist item was added: Spotify gives a Date, a timestamp, an ISO string or { timestamp }, by version. */
export function addedOf(item: any): { addedAt?: number } {
  const v = item?.addedAt ?? item?.added_at;
  const raw = v instanceof Date ? v.getTime() : typeof v === 'object' && v ? Number(v.timestamp ?? v.time) : typeof v === 'string' ? Date.parse(v) : Number(v);
  if (!Number.isFinite(raw) || raw <= 0) return {};
  // (seconds, not milliseconds, from some versions)
  return { addedAt: raw < 1e11 ? raw * 1000 : raw };
}

export function createSpicetifyAdapter(): SpotifyAdapter {
  const Player = Spicetify.Player;
  const History = Spicetify.Platform.History;
  /** who hears of the library's changes: nibify's own are told of here, should Spotify not */
  const libraryHeard = new Set<() => void>();
  /** the page you're on was reached by going back or forward (undefined: Spotify doesn't say) */
  let wentBack: boolean | undefined;
  let latest: string | undefined;
  let hearing: unknown;
  let stepsAsk: Record<string, unknown> | null = null;
  /** on its way back by nibify's own doing, or already asked about */
  let going = false;
  const own = <T>(go: () => T): T => {
    const was = going;
    going = true;
    try {
      return go();
    } finally {
      going = was;
    }
  };
  let pagesAsk: { original: (...a: any[]) => unknown; wrapped: (...a: any[]) => unknown } | null = null;
  const lyricsSeen = new Map<string, Lyrics | null>();
  // The songs of the records read last, each in Spotify's own order with all it counts (local files and episodes too):
  // a song pressed plays at once, its place known, not after the whole playlist is read again
  const orders = new Map<string, { at: number; uris: string[] }>();
  const ORDER_MS = 10 * 60_000;
  const keepOrder = (uri: string, uris: string[]) => {
    orders.delete(uri);
    orders.set(uri, { at: Date.now(), uris });
    if (orders.size > 12) orders.delete(orders.keys().next().value!);
  };
  /** where a song (its nth copy) is in a record read lately; -1 when it isn't known */
  const placeIn = (uri: string, song: string, copy: number): number => {
    const known = orders.get(uri);
    if (!known || Date.now() - known.at >= ORDER_MS) return -1;
    const first = known.uris.indexOf(song);
    let at = first;
    for (let n = 0; n < copy && at >= 0; n++) at = known.uris.indexOf(song, at + 1);
    return at < 0 ? first : at;
  };

  // Where the playing song is: Player.data.item, but Spicetify sets Player.data only after its first look at the
  // player (null until then, and after some updates), and older Spicetify calls it `track`. So look in every place.
  const playing = (): any => {
    const d = Player.data;
    const st = Player.origin?._state;
    const q = Spicetify.Queue?.track;
    return d?.item ?? d?.track ?? st?.item ?? st?.track ?? q?.contextTrack ?? (q?.uri ? q : null);
  };
  // What plays from (an album, a playlist): Spotify 1.3.13 can leave Player.data's context empty (seen while this
  // computer steers another one), so every place it keeps it is asked, the song's own metadata last.
  const CONTEXTS: [string, () => unknown][] = [
    ['data.context', () => Player.data?.context?.uri],
    ['data.context_uri', () => Player.data?.context_uri],
    ['origin.context', () => Player.origin?._state?.context?.uri],
    ['PlayerAPI._state', () => Spicetify.Platform?.PlayerAPI?._state?.context?.uri],
    ['PlayerAPI.getState', () => Spicetify.Platform?.PlayerAPI?.getState?.()?.context?.uri],
    ['track.metadata', () => playing()?.metadata?.context_uri],
  ];
  const DEALT = 'nibify:dealt';
  let dealt: { from: string; uri: string } | null = safe(() => JSON.parse(sessionStorage.getItem(DEALT) ?? 'null'), null);
  /** the record a list nibify mixed is of; any other address as it is */
  const recordFor = (uri: string): string => (dealt?.from === uri ? dealt.uri : uri);
  const contextOf = (): string | null => {
    for (const [, read] of CONTEXTS) {
      const v = safe(read, null);
      if (typeof v === 'string' && v.startsWith('spotify:')) return recordFor(v);
    }
    return null;
  };
  /** …and that list is what Spotify plays from now, not the record itself */
  const playsDealt = () => CONTEXTS.some(([, read]) => safe(read, null) === dealt?.from);
  /** nibify's own list on its way: the press it's for was let through already */
  let dealing = false;
  /** A record's songs in an order of nibify's own, for when Spotify's shuffle doesn't. Played from an address Spotify
   *  has nothing of its own for (from the record's own it plays the record, not the songs given); everything here still
   *  says it's the record (`recordFor`). */
  const deal = async (uri: string, order: readonly string[], first?: string): Promise<void> => {
    const list = [...new Set(order)].filter((u) => u !== first);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    if (first) list.unshift(first);
    // (16 hexadecimal digits, new each time, or Spotify could take it for the list it has)
    const made = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    dealt = { from: `spotify:user:${encodeURIComponent(Spicetify.Platform.username || 'nibify')}:folder:${made}`, uri };
    safe(() => sessionStorage.setItem(DEALT, JSON.stringify(dealt)), undefined);
    dealing = true;
    try {
      await Spicetify.Platform.PlayerAPI.play({ uri: dealt.from, pages: [{ items: list.slice(0, 1000).map((u) => ({ uri: u, type: 'track' })) }] }, { featureIdentifier: 'nibify' }, {});
    } finally {
      dealing = false;
    }
  };
  /** the songs that came after Shuffle was pressed, by their places in the record (for the Report: a loop shows) */
  let after: { uri: string; order: readonly string[]; places: number[]; lined: string[] } | null = null;
  let following = false;
  const follow = (uri: string, order: readonly string[]) => {
    after = { uri, order, places: [], lined: [] };
    if (following) return;
    following = true;
    Player.addEventListener?.('songchange', () => {
      const now = playing()?.uri;
      if (after && followed === pressed && after.places.length < 12 && now && contextOf() === after.uri) {
        const mine = after;
        const place = (u: string) => mine.order.indexOf(u) + 1;
        const at = mine.places.push(place(now)) - 1;
        // (what Spotify means to play next, once it has said so: a loop is in there before it's heard)
        setTimeout(() => {
          const { queued, nextFrom } = queue();
          const next = nextFrom.slice(0, 5).map((e) => place(e.track.uri));
          mine.lined[at] = `${mine.places[at]}${dealt?.uri === mine.uri && playsDealt() ? ' (nibify’s mix)' : ''}${safe(() => Player.getShuffle(), false) ? '' : ' (shuffle off)'} then ${queued.length ? `${queued.length} queued, ` : ''}${next.join(' ') || 'nothing'} of ${nextFrom.length}`;
        }, 700);
      }
    });
  };
  /** (for the Report) */
  let playedHow = '(none yet)';
  /** what became of the last Shuffle, and the press it was: kept when a song is pressed after */
  let shuffledHow = '';
  let followed = 0;
  let readHow = '(none yet)';
  /** how the last playlist's play counts were found, for the report */
  let streamsHow = '(not asked)';
  /** …and the songs recommended for it */
  let recommendedHow = '(not asked)';
  /** the counts found so far: a playlist opened again has them at once */
  const streamsOf = new Map<string, number>();
  /** the songs Spotify was asked about and had no count for: not asked again until Spotify starts again */
  const countless = new Set<string>();
  /** counts the records played from here: a later press ends the looking after an earlier one */
  let pressed = 0;
  // A song played by the place it had as its playlist was last read: changed since on another device, that place may be
  // another song's. When it isn't the one that starts, the playlist is read again, and played from where the
  // song is now; only when it has moved, so nothing is ever started twice in vain.
  const rightSong = async (uri: string, song: string, copy: number, index: number, before: string | undefined, still: () => boolean): Promise<void> => {
    if (before === song) return void (playedHow += ', it was playing already');
    const t = performance.now();
    let now = before;
    for (let i = 0; i < 15 && still() && now === before; i++) {
      await new Promise((r) => setTimeout(r, 100));
      now = playing()?.uri;
    }
    // (nothing new started: its old place may hold the song that was playing already)
    if (!still()) return;
    const ms = Math.round(performance.now() - t);
    playedHow += now === song ? `, started after ${ms} ms` : now === before ? `, nothing new started in ${ms} ms` : `, ANOTHER song started after ${ms} ms`;
    if (!uri.startsWith('spotify:playlist:') || !now || now === song || contextOf() !== uri) return;
    orders.delete(uri);
    await adapter.playlist(uri);
    const at = placeIn(uri, song, copy);
    if (!still()) return;
    const moved = at >= 0 && at !== index;
    playedHow += moved ? `, it had moved to ${at}: played from there` : `, still at ${at} when read again: left as it was`;
    if (moved) await Player.playUri(uri, {}, { skipTo: { uri: song, index: at } });
  };
  /** what Spotify says can't be changed while this plays */
  const cant = (): Pick<NowPlaying, 'cant'> => {
    const may = safe(() => (Player.data as any)?.restrictions ?? Player.origin?._state?.restrictions, null);
    if (!may) return {};
    const no = { ...(may.canToggleShuffle === false ? { shuffle: true as const } : {}), ...(may.canToggleRepeatContext === false ? { repeatAll: true as const } : {}), ...(may.canToggleRepeatTrack === false ? { repeatOne: true as const } : {}) };
    return Object.keys(no).length ? { cant: no } : {};
  };
  /** the last that played and was no video: what a video that comes next may be of (filmed.ts) */
  let song: Track | null = null;
  /** the songs last seen beside it in the queue: once a video plays, the queue has the video there */
  let beside: Track[] = [];
  let besideOf = '';
  const BESIDE = 6;
  const seeBeside = (): void => {
    const { prevTracks, nextTracks } = safe(() => Spicetify.Queue as any, null) ?? {};
    const near = [prevTracks?.at?.(-1), nextTracks?.[0], nextTracks?.[1]].map((e: any) => e?.contextTrack ?? e).filter((t: any) => t?.uri);
    const key = near.map((t: any) => t.uri).join();
    if (key === besideOf) return;
    besideOf = key;
    const now = near.map((t: any) => toTrack({ uri: t.uri, metadata: t.metadata })).filter((t): t is Track => !!t && !t.isVideo && !!t.album.uri);
    beside = [...now, ...beside.filter((t) => !now.some((n) => n.uri === t.uri))].slice(0, BESIDE);
  };
  const trackNow = (): Track | null => {
    const track = withLength(toTrack(playing()), () => safe(() => Player.getDuration(), 0));
    if (!track) return null;
    const as = filmed(track, song, ...beside);
    seeBeside();
    if (!as.isVideo) song = as;
    return as;
  };
  const THEIR_SHUFFLE = ".Root__now-playing-bar .player-controls__left > button:first-child:not([data-testid]), .Root__now-playing-bar [data-testid='control-button-shuffle']";
  /** Smart Shuffle as Spotify's own button in its bar shows it: marked 'mixed' in some versions; in others (the owner's) it says
   *  so only in the listener's language, but has another drawing. How it's drawn with shuffle off is kept, to know that by.
   *  (An album has no Smart Shuffle: whatever is drawn there is the plain one) */
  const PLAIN_KEY = 'nibify:shuffle-drawn';
  let plain: string | null = safe(() => Spicetify.LocalStorage.get(PLAIN_KEY), null) || null;
  const drawnSmart = (): boolean => {
    const button = document.querySelector(THEIR_SHUFFLE);
    if (!button) return false;
    const marked = button.getAttribute('aria-checked');
    if (marked) return marked === 'mixed';
    const drawn = [...button.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ');
    if (!drawn) return false;
    const on = safe(() => Player.getShuffle(), false);
    if ((!on || contextOf()?.startsWith('spotify:album:')) && drawn !== plain) {
      plain = drawn;
      safe(() => Spicetify.LocalStorage.set(PLAIN_KEY, drawn), undefined);
    }
    return on && !!plain && drawn !== plain;
  };
  const smart = (): boolean => safe(() => (Player.data as any)?.smartShuffle, false) === true || safe(() => (Player.origin as any)?._state?.smartShuffle, false) === true || drawnSmart();
  /** off, on, smart: as Spotify says now */
  const mode = () => (smart() ? 2 : safe(() => Player.getShuffle(), false) ? 1 : 0);
  /** Presses Spotify's own Shuffle in its bar, which has no name of its own but its place: the one way there is to Smart
   *  Shuffle. Whether that changed anything. */
  const pressTheirs = async (): Promise<boolean> => {
    const button = document.querySelector<HTMLButtonElement>(THEIR_SHUFFLE);
    if (!button || button.disabled) return false;
    const was = mode();
    button.click();
    for (let i = 0; i < 30 && mode() === was; i++) await new Promise((r) => setTimeout(r, 50));
    return mode() !== was;
  };
  const nowPlaying = (): NowPlaying => ({
    track: trackNow(),
    contextUri: contextOf(),
    positionMs: safe(() => Player.getProgress(), 0),
    paused: !safe(() => Player.isPlaying(), false),
    shuffle: safe(() => Player.getShuffle(), false) || smart(),
    ...(smart() ? { smart: true as const } : {}),
    ...(dealt && playsDealt() ? { mixed: true as const } : {}),
    repeat: REPEATS[safe(() => Player.getRepeat(), 0)] ?? 'off',
    ...cant(),
    volume: safe(() => Player.getVolume(), 0),
    muted: safe(() => Player.getMute(), false),
    liked: safe(() => Player.getHeart(), false),
  });
  const queue = (): Queue => readQueue(Spicetify.Queue?.nextTracks);
  const ref = (e: QueueEntry) => ({ uri: e.track.uri, uid: e.uid });
  // Spotify's own Web API, through Spicetify (a fallback where the desktop app's own API is missing)
  /** (a Spotify whose playlist doesn't say whose it is: as the library has it) */
  // (all of the library is read for it, and the songs wait for the answer: kept a minute, not asked for each one opened)
  let library: { at: number; tree: Promise<any> } | null = null;
  const inLibrary = async (uri: string): Promise<any> => {
    if (!library || Date.now() - library.at > 60_000) library = { at: Date.now(), tree: Promise.resolve(safe(() => Spicetify.Platform.RootlistAPI.getContents({}), null)).catch(() => (library = null)) };
    const seek = (items: any[] = []): any => {
      for (const i of items) {
        if (i?.uri === uri) return i;
        const inside = i?.items && seek(i.items);
        if (inside) return inside;
      }
    };
    return seek((await library.tree)?.items);
  };
  const web = (method: 'get' | 'post' | 'put', path: string, body?: unknown) => Spicetify.CosmosAsync[method](`https://api.spotify.com/v1${path}`, body);

  const listen = (event: string) => (cb: (now: NowPlaying) => void) => {
    const handler = () => cb(nowPlaying());
    Player.addEventListener(event, handler);
    return () => Player.removeEventListener(event, handler);
  };

  const adapter: SpotifyAdapter = {
    nowPlaying,
    onSongChange: listen('songchange'),
    onPlayPause: listen('onplaypause'),

    togglePlay: () => Player.togglePlay(),
    next: () => Player.next(),
    previous: () => Player.back(),
    seek: (ms) => Player.seek(ms),
    async cycleShuffle() {
      const was = mode();
      if (!(await pressTheirs())) await this.setShuffle(!was);
    },
    async smartShuffle() {
      // (off, on, smart, off: gone round to off again, this one has none)
      for (let i = 0; i < 2 && mode() < 2; i++) {
        const was = mode();
        if (!(await pressTheirs()) || mode() < was) break;
      }
      if (!mode()) await this.setShuffle(true);
      return mode() === 2;
    },
    async setShuffle(on) {
      // (off from Smart Shuffle: the next way round on Spotify's own button)
      if (!on && smart() && (await pressTheirs()) && !mode()) return;
      if (safe(() => Player.getShuffle(), !on) === on) return;
      // (Player.setShuffle gives nothing to wait for; PlayerAPI's own, which it calls, does)
      const own = Player.origin;
      await (typeof own?.setShuffle === 'function' ? own.setShuffle(on) : Player.setShuffle(on));
      for (let i = 0; i < 30 && safe(() => Player.getShuffle(), on) !== on; i++) await new Promise((r) => setTimeout(r, 50));
      if (safe(() => Player.getShuffle(), on) !== on) throw new Error('shuffle stayed as it was');
    },
    async setRepeat(mode) {
      const is = () => safe(() => Player.getRepeat(), -1);
      const to = REPEATS.indexOf(mode);
      const own = Player.origin;
      await (typeof own?.setRepeat === 'function' ? own.setRepeat(to) : Player.setRepeat(to));
      for (let i = 0; i < 30 && is() !== to; i++) await new Promise((r) => setTimeout(r, 50));
      if (is() !== to) throw new Error(`repeat stayed at ${is()}`);
    },
    setVolume: (v) => Player.setVolume(Math.min(Math.max(0, v), 1)),
    toggleMute: () => Player.toggleMute(),
    async setLiked(uri, on) {
      const library = Spicetify.Platform?.LibraryAPI;
      if (library?.add) {
        await (on ? library.add({ uris: [uri] }) : library.remove({ uris: [uri] }));
        return libraryHeard.forEach((cb) => cb());
      }
      if (playing()?.uri === uri && safe(() => Player.getHeart(), false) !== on) Player.toggleHeart();
    },
    async inLibrary(uris) {
      const got = await Spicetify.Platform.LibraryAPI.contains(...uris);
      if (!Array.isArray(got)) throw new Error(`Spotify gave no answer about ${uris.length} of the library`);
      return got.map(Boolean);
    },
    onLibraryChange(cb) {
      libraryHeard.add(cb);
      const events = safe(() => Spicetify.Platform.LibraryAPI.getEvents(), null);
      safe(() => events?.addListener('update', cb), null);
      return () => {
        libraryHeard.delete(cb);
        safe(() => events?.removeListener('update', cb), null);
      };
    },
    async newestLiked(most) {
      const got = await Spicetify.Platform.LibraryAPI.getTracks({ limit: most, offset: 0, sort: { field: 'ADDED_AT', order: 'DESC' } });
      // (and by their dates here too, should Spotify not mind the order asked for)
      const at = (i: any) => new Date(i?.addedAt ?? 0).getTime() || 0;
      const songs = (got?.items ?? []).filter((i: any) => /^spotify:track:/.test(i?.uri ?? '') && i.isPlayable !== false);
      return songs.sort((a: any, b: any) => at(b) - at(a)).slice(0, most).map((i: any) => i.uri);
    },

    queue,
    onQueueChange(cb) {
      // Spotify's player says 'queue_update' (lyrics-plus and Full App Display listen the same way)
      const events = Player.origin?._events ?? Spicetify.Platform?.PlayerAPI?._events;
      const handler = () => cb(queue());
      events?.addListener?.('queue_update', handler);
      Player.addEventListener('songchange', handler);
      return () => {
        events?.removeListener?.('queue_update', handler);
        Player.removeEventListener('songchange', handler);
      };
    },
    addToQueue: (uris) => Spicetify.addToQueue(uris.map((uri) => ({ uri }))),
    async removeFromQueue(uid) {
      const uids = new Set([uid].flat());
      const q = queue();
      const gone = [...q.queued, ...q.nextFrom].filter((e) => uids.has(e.uid));
      if (gone.length) await Spicetify.removeFromQueue(gone.map(ref));
    },
    async moveInQueue(uid, to) {
      const list = queue().queued;
      const uids = new Set([uid].flat());
      const moved = list.filter((x) => uids.has(x.uid));
      const rest = list.filter((x) => !uids.has(x.uid));
      if (!moved.length || !rest.length) return;
      const at = Math.max(0, Math.min(to, rest.length));
      const where = at < rest.length ? { before: ref(rest[at]!) } : { after: ref(rest[rest.length - 1]!) };
      await Spicetify.Platform.PlayerAPI.reorderQueue(moved.map(ref), where);
    },
    async jumpTo(uid) {
      // Everything ahead of it leaves the queue; then it is next.
      const q = queue();
      const all = [...q.queued, ...q.nextFrom];
      const at = all.findIndex((e) => e.uid === uid);
      if (at < 0) return;
      if (at > 0) await Spicetify.removeFromQueue(all.slice(0, at).map(ref));
      Player.next();
    },

    playsHere: () => safe(() => Spicetify.Platform?.ConnectAPI?.state?.activeDevice?.isLocal, true) !== false,
    async devices(): Promise<Device[]> {
      const connect = Spicetify.Platform?.ConnectAPI;
      const list: any[] = connect?.state?.devices ?? (await web('get', '/me/player/devices'))?.devices ?? [];
      return list.map((d) => ({
        id: String(d.id),
        name: String(d.name ?? ''),
        type: String(d.type ?? 'unknown').toLowerCase(),
        active: !!(d.isActive ?? d.is_active ?? d.isCurrent),
      }));
    },
    // (Spotify Connect's active device; when Spotify doesn't say, here: this computer is where Spicetify runs)
    playingHere() {
      const active = safe(() => Spicetify.Platform?.ConnectAPI?.state?.activeDevice, null);
      return !active || active.isLocal !== false;
    },
    playingOn() {
      const d = safe(() => Spicetify.Platform?.ConnectAPI?.state?.activeDevice, null);
      if (!d || d.isLocal !== false) return null;
      return { id: String(d.id), name: String(d.name ?? ''), type: String(d.type ?? 'unknown').toLowerCase(), active: true };
    },
    // As Spotify's own device picker: Spotify Connect moves the music (and its playing on); when the music hasn't moved
    // a moment later (the owner's Spotify 1.3.13 didn't), the Web API is asked to move it and play there.
    // Back to this computer (the owner's: moving away worked, coming back didn't), Spotify's own way is to pull it
    // here (ConnectAPI.pullToLocal), which is tried first, then the same as for any device.
    async transferTo(id) {
      const connect = Spicetify.Platform?.ConnectAPI;
      const moved = () => safe(() => String(connect?.state?.activeDevice?.id) === id, false);
      const target = safe(() => (connect?.state?.devices ?? []).find((d: any) => String(d.id) === id), null);
      const wait = async () => {
        for (let i = 0; i < 10 && !moved(); i++) await new Promise((r) => setTimeout(r, 200));
        return moved();
      };
      if (target?.isLocal && typeof connect?.pullToLocal === 'function') {
        try {
          await connect.pullToLocal();
        } catch {
          // (the next way)
        }
        if (await wait()) return;
      }
      if (typeof connect?.transferPlayback === 'function') {
        try {
          await connect.transferPlayback(id, {});
        } catch {
          // (the Web API, below)
        }
        if (await wait()) return;
      }
      await web('put', '/me/player', { device_ids: [id], play: true });
    },
    // About an artist: Spotify's own GraphQL (queryArtistOverview, what its Now playing panel shows), else the Web API
    // (no story, no listeners), else nothing.
    async artist(uri): Promise<ArtistInfo | null> {
      const viaGraphQL = async (): Promise<ArtistInfo | null> => {
        const G = Spicetify.GraphQL;
        if (!G?.Definitions?.queryArtistOverview) return null;
        const locale = safe(() => Spicetify.Locale?.getLocale?.(), 'en');
        const a = (await G.Request(G.Definitions.queryArtistOverview, { uri, locale, includePrerelease: false }))?.data?.artistUnion;
        if (!a?.profile?.name) return null;
        return {
          uri,
          name: a.profile.name,
          imageUrl: coverHttps(biggest(a.visuals?.avatarImage?.sources) ?? biggest(a.headerImage?.data?.sources)),
          monthlyListeners: a.stats?.monthlyListeners ?? null,
          bio: a.profile.biography?.text ?? '',
          followers: a.stats?.followers ?? null,
          worldRank: a.stats?.worldRank || null,
          gallery: (a.visuals?.gallery?.items ?? []).map((i: any) => coverHttps(biggest(i?.sources))).filter(Boolean),
          bannerUrl: coverHttps(biggest(a.headerImage?.data?.sources) ?? biggest(a.visuals?.headerImage?.sources)),
          popular: safe(() => popularOf(a), []),
          topAlbums: safe(() => topAlbumsOf(a), []),
          related: safe(() => relatedOf(a), []),
        };
      };
      const viaWebApi = async (): Promise<ArtistInfo | null> => {
        const a = await web('get', `/artists/${uri.split(':').pop()}`);
        if (!a?.name) return null;
        return { uri, name: a.name, imageUrl: coverHttps(biggest(a.images)), monthlyListeners: null, bio: '', followers: a.followers?.total ?? null, worldRank: null, gallery: [] };
      };
      return (await viaGraphQL().catch(() => null)) ?? (await viaWebApi().catch(() => null));
    },
    // Everything an artist has put out, as the 2D view's Full discography reads it. (Spotify loads its own definition of
    // the question only once its discography page has been opened: until then it's asked by its id.)
    async discography(uri): Promise<Discography> {
      const G = Spicetify.GraphQL;
      const ask = G?.Definitions?.queryArtistDiscographyAll ?? {
        name: 'queryArtistDiscographyAll',
        operation: 'query',
        sha256Hash: '5e07d323febb57b4a56a42abbf781490e58764aa45feb6e3dc0591564fc56599',
        value: null,
      };
      const page = async (offset: number) => {
        const all = (await G.Request(ask, { uri, offset, limit: 50, order: 'DATE_DESC' }))?.data?.artistUnion?.discography?.all;
        if (!all) throw new Error(`Spotify gave no discography for ${uri}`);
        return all;
      };
      const about = this.artist(uri).catch(() => null);
      const first = await page(0);
      const rest: Promise<any>[] = [];
      for (let offset = 50; offset < (first.totalCount ?? 0); offset += 50) rest.push(page(offset));
      const KINDS: Record<string, Release['kind']> = { EP: 'ep', SINGLE: 'single', COMPILATION: 'compilation' };
      const releases = [first, ...(await Promise.all(rest))]
        .flatMap((all: any) => all.items ?? [])
        .map((it: any) => it?.releases?.items?.[0])
        .filter((r: any) => r?.id)
        .map((r: any): Release => ({
          uri: `spotify:album:${r.id}`,
          name: r.name ?? '',
          coverUrl: coverHttps(biggest(r.coverArt?.sources)),
          kind: KINDS[r.type] ?? 'album',
          date: r.date?.isoString?.slice(0, 10) || String(r.date?.year ?? ''),
          songs: r.tracks?.totalCount ?? 0,
        }));
      const artist = await about;
      const { monthlyListeners, bannerUrl, popular, topAlbums, related } = artist ?? {};
      return { uri, name: artist?.name ?? '', imageUrl: artist?.imageUrl ?? null, releases, monthlyListeners, bannerUrl, popular, topAlbums, related };
    },
    // #9. An album with its songs' disc and number. First Spotify's own GraphQL (getAlbum, as the 2D view reads
    // everything), then the Web API through CosmosAsync, which Spotify may refuse; an empty answer is a failure.
    async album(uri): Promise<Album> {
      const viaGraphQL = async (): Promise<Album | null> => {
        const G = Spicetify.GraphQL;
        if (!G?.Definitions?.getAlbum) return null;
        const locale = safe(() => Spicetify.Locale?.getLocale?.(), 'en');
        // (the first page says how many there are: the others all at once)
        const read = async (offset: number) => (await G.Request(G.Definitions.getAlbum, { uri, locale, offset, limit: 50 }))?.data?.albumUnion;
        const songsOf = (x: any) => x?.tracksV2 ?? x?.tracks;
        const a: any = await read(0);
        const rest: Promise<any>[] = [];
        for (let offset = 50; offset < (songsOf(a)?.totalCount ?? 0); offset += 50) rest.push(read(offset));
        const items: any[] = [a, ...(await Promise.all(rest))].flatMap((x) => songsOf(x)?.items ?? []);
        if (!a || !items.length) return null;
        // (a song that doesn't say its disc: from the album's discs, in order, by how many songs each holds)
        const discOf: number[] = [];
        for (const d of a.discs?.items ?? []) for (let i = 0; i < (d.tracks?.totalCount ?? 0); i++) discOf.push(d.number ?? 1);
        const coverUrl = coverHttps([...(a.coverArt?.sources ?? [])].sort((x: any, y: any) => (y.width ?? 0) - (x.width ?? 0))[0]?.url);
        const artists = (x: any): Artist[] => (x?.artists?.items ?? []).map((r: any) => ({ name: r.profile?.name ?? '', uri: r.uri }));
        return {
          uri,
          name: a.name ?? '',
          artists: (a.artists?.items ?? []).map((r: any) => {
            // (their picture, as Spotify's own page has it beside the name: the smallest that's sharp at that size)
            const sizes = [...(r.visuals?.avatarImage?.sources ?? [])].sort((x: any, y: any) => (x.width ?? 0) - (y.width ?? 0));
            const imageUrl = coverHttps((sizes.find((s: any) => s.width >= 64) ?? sizes.at(-1))?.url);
            return { name: r.profile?.name ?? '', uri: r.uri, ...(imageUrl ? { imageUrl } : {}) };
          }),
          coverUrl,
          ...outOf(a.date?.isoString, a.date?.precision ?? 'DAY', a.label),
          songs: items.map((it: any, i: number) => {
            const t = it.track ?? it;
            return {
              uri: t.uri,
              name: t.name ?? '',
              artists: artists(t),
              album: { name: a.name ?? '', uri },
              durationMs: t.duration?.totalMilliseconds ?? 0,
              coverUrl,
              disc: t.discNumber ?? discOf[i] ?? 1,
              n: t.trackNumber ?? i + 1,
              ...(Number(t.playcount) > 0 ? { streams: Number(t.playcount) } : {}),
              ...(t.contentRating?.label === 'EXPLICIT' ? { explicit: true } : {}),
            };
          }),
        };
      };
      const viaWebApi = async (): Promise<Album | null> => {
        const a = await web('get', `/albums/${uri.split(':').pop()}`);
        let items: any[] = a?.tracks?.items ?? [];
        for (let next = a?.tracks?.next; next; ) {
          const page = await Spicetify.CosmosAsync.get(next);
          items = items.concat(page?.items ?? []);
          next = page?.next;
        }
        if (!items.length) return null;
        const coverUrl = coverHttps(a?.images?.[0]?.url);
        const artists = (x: any): Artist[] => (x?.artists ?? []).map((r: any) => ({ name: r.name, uri: r.uri }));
        return {
          uri,
          name: a?.name ?? '',
          artists: artists(a),
          coverUrl,
          ...outOf(a?.release_date, a?.release_date_precision ?? 'day', a?.label),
          songs: items.map((t: any, i: number) => ({
            uri: t.uri,
            name: t.name ?? '',
            artists: artists(t),
            album: { name: a?.name ?? '', uri },
            durationMs: t.duration_ms ?? 0,
            coverUrl,
            disc: t.disc_number ?? 1,
            n: t.track_number ?? i + 1,
            ...(t.explicit ? { explicit: true } : {}),
          })),
        };
      };
      const album = (await viaGraphQL().catch(() => null)) ?? (await viaWebApi().catch(() => null));
      if (!album) throw new Error(`Spotify gave no songs for ${uri}`);
      keepOrder(uri, [...album.songs].sort((a, b) => a.disc - b.disc || a.n - b.n).map((s) => s.uri));
      return album;
    },
    // A playlist's songs: PlaylistAPI, as the 2D view reads them (it can hold ten thousand: read in pages, those after
    // the first all at once). Its name and picture from getMetadata, where there is one.
    async playlist(uri): Promise<Album> {
      const P = Spicetify.Platform.PlaylistAPI;
      const PAGE = 500;
      const read = (offset: number) => P.getContents(uri, { offset, limit: PAGE });
      const about = Promise.resolve(safe(() => P.getMetadata?.(uri), null)).catch(() => null);
      // (whichever of the two knows it is yours: the playlist itself, or your library's list. Asked while the songs are read)
      const may = about.then(async (m) => {
        const adds = (i: any) => !!(i?.isOwnedBySelf || i?.isCollaborative || i?.canAdd);
        if (m?.isOwnedBySelf) return { editable: true, own: true };
        // (songs may be put in someone else's shared one too: that alone doesn't say it's yours)
        const it = await inLibrary(uri);
        return { editable: !!m?.permissions?.canEditItems || adds(m) || adds(it), own: !!it?.isOwnedBySelf };
      });
      const t = performance.now();
      const first = await read(0);
      let items: any[] = first?.items ?? [];
      if (items.length >= PAGE && first.totalLength > items.length) {
        const rest: Promise<any>[] = [];
        for (let offset = PAGE; offset < first.totalLength; offset += PAGE) rest.push(read(offset));
        items = items.concat(...(await Promise.all(rest)).map((r) => r?.items ?? []));
      } else if (items.length === PAGE && first.totalLength === undefined) {
        // (it doesn't say how many there are: on until a page isn't full)
        for (let page = items; page.length === PAGE && items.length < 10_000; items = items.concat(page)) page = (await read(items.length))?.items ?? [];
      }
      const songsAt = performance.now();
      keepOrder(uri, items.map((t: any) => t?.uri));
      const [meta, { editable, own }] = await Promise.all([about, may]);
      readHow = `${items.length} songs in ${Math.round(songsAt - t)} ms, whose it is ${Math.round(performance.now() - songsAt)} ms after: ${own ? 'yours' : editable ? 'shared with you' : 'not yours'}`;
      return {
        uri,
        name: meta?.name ?? '',
        artists: meta?.owner?.displayName ? [{ name: meta.owner.displayName, uri: meta.owner.uri ?? '', ...(coverHttps(meta.owner.images?.[0]?.url) ? { imageUrl: coverHttps(meta.owner.images[0].url) } : {}) }] : [],
        coverUrl: coverHttps(meta?.images?.[0]?.url),
        songs: items
          .filter((t: any) => t?.uri?.startsWith('spotify:track:'))
          .map((t: any, i: number) => ({
            uri: t.uri,
            name: t.name ?? '',
            artists: (t.artists ?? []).map((a: any) => ({ name: a.name, uri: a.uri })),
            album: { name: t.album?.name ?? '', uri: t.album?.uri ?? '' },
            durationMs: t.duration?.milliseconds ?? 0,
            coverUrl: coverHttps(t.album?.images?.[0]?.url),
            disc: 1,
            n: i + 1,
            ...addedOf(t),
            ...(t.isExplicit ? { explicit: true } : {}),
            ...(t.uid ? { uid: t.uid } : {}),
          })),
        editable,
        own,
      };
    },
    async radio(songUri) {
      const token = safe(() => Spicetify.Platform.AuthorizationAPI.getState().token.accessToken, null);
      if (!token) throw new Error('no token');
      const r = await fetch(`https://spclient.wg.spotify.com/inspiredby-mix/v2/seed_to_playlist/${songUri}?response-format=json`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const list = (await r.json())?.mediaItems?.[0]?.uri;
      if (!list) throw new Error('no radio');
      const items: any[] = (await Spicetify.Platform.PlaylistAPI.getContents(list, { offset: 0, limit: 100 }))?.items ?? [];
      return items
        .filter((t: any) => t?.uri?.startsWith('spotify:track:') && t.uri !== songUri)
        .map((t: any) => ({
          uri: t.uri,
          name: t.name ?? '',
          artists: (t.artists ?? []).map((a: any) => ({ name: a.name, uri: a.uri })),
          album: { name: t.album?.name ?? '', uri: t.album?.uri ?? '' },
          durationMs: t.duration?.milliseconds ?? 0,
          coverUrl: coverHttps(t.album?.images?.[0]?.url),
        }));
    },
    async albumOfSong(uri) {
      const now = playing();
      if (now?.uri === uri && now.album.uri) return now.album.uri;
      const G = Spicetify.GraphQL;
      const id = uri.split(':')[2];
      for (const ask of [
        async () => (await G.Request(G.Definitions.getTrack, { uri }))?.data?.trackUnion?.albumOfTrack?.uri,
        async () => (await Spicetify.CosmosAsync.get(`https://api.spotify.com/v1/tracks/${id}`))?.album?.uri,
      ]) {
        const found = await ask().catch(() => null);
        if (typeof found === 'string' && found.startsWith('spotify:album:')) return found;
      }
      return null;
    },
    // Songs that go with a playlist. The service behind Spotify's own "Recommended" isn't written down anywhere, and may
    // refuse: then the radio of one of the playlist's songs, which is made of songs that go with it too.
    async recommended(uri, songs, skip, most) {
      const has = new Set([...songs.map((s) => s.uri), ...skip]);
      const names = new Set(songs.map((s) => `${s.name}|${s.artists[0]?.name}`.toLowerCase()));
      const fresh = (list: Track[]) => list.filter((t) => t.uri.startsWith('spotify:track:') && t.name && !has.has(t.uri) && !names.has(`${t.name}|${t.artists[0]?.name}`.toLowerCase()) && has.add(t.uri)).slice(0, most);
      const token = safe(() => Spicetify.Platform.AuthorizationAPI.getState().token.accessToken, null);
      const at = (uri: string | undefined, kind: string, id: string) => uri ?? (id ? `spotify:${kind}:${id}` : '');
      const read = (r: any): Track[] =>
        (r?.recommendedTracks ?? []).map((t: any) => ({
          uri: at(t.uri, 'track', t.id ?? t.originalId),
          name: t.name ?? '',
          artists: (t.artists ?? []).map((a: any) => ({ name: a.name ?? '', uri: at(a.uri, 'artist', a.id) })),
          album: { name: t.album?.name ?? '', uri: at(t.album?.uri, 'album', t.album?.id) },
          durationMs: Number(t.duration ?? t.durationMs ?? t.duration_ms) || 0,
          coverUrl: coverHttps(t.album?.largeImageUrl ?? t.album?.imageUrl),
        }));
      const url = 'https://spclient.wg.spotify.com/playlistextender/extendp/';
      const body = { playlistURI: uri, trackSkipIDs: [...has].filter((u) => u.startsWith('spotify:track:')).slice(-400).map((u) => u.split(':')[2]), numResults: most };
      const ways: [string, () => Promise<Track[]>][] = [
        ['asked', async () => {
          if (!token) throw new Error('no token');
          const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return read(await r.json());
        }],
        ['asked by Cosmos', async () => read(await Spicetify.CosmosAsync.post(url, body))],
        ['a song’s radio', async () => {
          const seeds = songs.filter((s) => s.uri.startsWith('spotify:track:'));
          const seed = seeds[Math.floor(Math.random() * seeds.length)];
          if (!seed) throw new Error('no song to go by');
          return this.radio(seed.uri);
        }],
      ];
      const how: string[] = [];
      let answered = false;
      for (const [name, ask] of ways) {
        try {
          const found = fresh(await ask());
          answered = true;
          how.push(`${name}: ${found.length}`);
          if (found.length) return found;
        } catch (e) {
          how.push(`${name}: ${String((e as Error)?.message ?? e).replace(/spotify:\S+|https?:\S+/g, '…').slice(0, 60)}`);
        } finally {
          recommendedHow = how.join('; ');
        }
      }
      if (!answered) throw new Error('Spotify recommended nothing');
      return [];
    },
    // Spotify's playlists come without how much their songs are played. Its own requests may tell (their names aren't
    // sure from one version to the next, so what comes back is read wherever it is); else the songs' albums do, as they
    // do for an album opened here.
    async playlistStreams(uri, songs, gone) {
      const G = Spicetify.GraphQL;
      const locale = safe(() => Spicetify.Locale.getLocale(), '') ?? '';
      const missing = () => songs.filter((s) => s.uri.startsWith('spotify:track:') && !streamsOf.has(s.uri) && !countless.has(s.uri));
      const keep = (t: any) => {
        const uri = t?.uri ?? t?._uri;
        if (uri && Number(t.playcount) > 0) streamsOf.set(uri, Number(t.playcount));
      };
      /** a few at a time; one that fails is only its own songs without */
      const each = async <T>(of: T[], ask: (x: T) => Promise<void>) => {
        const left = [...of];
        await Promise.all(Array.from({ length: 4 }, async () => {
          for (let x = left.shift(); x !== undefined && !gone?.aborted; x = left.shift()) await ask(x).catch(() => {});
        }));
      };
      const how: string[] = [];
      for (const name of ['fetchPlaylist', 'fetchPlaylistContents']) {
        const def = safe(() => G.Definitions[name], null);
        if (!def || !missing().length || gone?.aborted) continue;
        const PAGE = 100;
        const read = async (offset: number) => {
          const items = (await G.Request(def, { uri, offset, limit: PAGE, enableWatchFeedEntrypoint: false }))?.data?.playlistV2?.content?.items ?? [];
          for (const it of items) keep(it?.itemV2?.data ?? it?.item?.data);
        };
        const before = missing().length;
        await read(0).catch(() => {});
        // (nothing in the first of them: nor in the rest)
        if (missing().length < before) await each(Array.from({ length: Math.ceil(songs.length / PAGE) - 1 }, (_, i) => (i + 1) * PAGE), read);
        how.push(`${name} ${before - missing().length}`);
      }
      const albums = [...new Set(missing().map((s) => s.album.uri).filter((a) => a.startsWith('spotify:album:')))].slice(0, 120);
      if (albums.length && G?.Definitions?.getAlbum && !gone?.aborted) {
        const before = missing().length;
        await each(albums, async (album) => {
          const a = (await G.Request(G.Definitions.getAlbum, { uri: album, locale, offset: 0, limit: 50 }))?.data?.albumUnion;
          if (!a) return;
          for (const it of (a.tracksV2 ?? a.tracks)?.items ?? []) keep(it?.track);
          for (const s of songs) if (s.album.uri === album && !streamsOf.has(s.uri)) countless.add(s.uri);
        });
        how.push(`${albums.length} albums ${before - missing().length}`);
      }
      // (opened again, they're known: how they were found is still what's told)
      if (how.length) streamsHow = `${how.join(', ')}, ${songs.filter((s) => !streamsOf.has(s.uri)).length} of ${songs.length} without`;
      return new Map(songs.flatMap((s) => (streamsOf.has(s.uri) ? [[s.uri, streamsOf.get(s.uri)!] as const] : [])));
    },
    // Player.playUri hands its options to PlayerAPI.play, whose skipTo starts the album at a song. Spotify wants the
    // song's place in the record as well as its uri (as spotify-reimagined's playFrom gives it); the uri alone can
    // start the record from its first song.
    // Spotify's own plays all go through Platform.PlayerAPI.play(context, origin, options) (Player.playUri too):
    // wrapped, each is asked first. (Unverified on real Spotify that every button uses it: the lock also watches.)
    playReport() {
      const connect = Spicetify.Platform?.ConnectAPI;
      const state = safe(() => connect?.state, null);
      const pick = (d: any) => (d ? { isLocal: d.isLocal, isActive: d.isActive, isCurrent: d.isCurrent, type: d.type, keys: Object.keys(d).sort().join(',') } : null);
      const api = Spicetify.Platform?.PlayerAPI;
      return {
        hasConnectAPI: !!connect,
        connectWays: connect ? ['transferPlayback', 'pullToLocal'].filter((k) => typeof connect[k] === 'function').join(',') : null,
        stateKeys: state ? Object.keys(state).sort().join(',') : null,
        activeDevice: pick(state?.activeDevice),
        devices: (state?.devices ?? []).map(pick),
        hasPlayerAPI: !!api,
        playGuarded: api?.play?.name === 'wrapped',
        play: api ? { type: typeof api.play, name: safe(() => api.play?.name, '?'), own: Object.prototype.hasOwnProperty.call(api, 'play'), frozen: Object.isFrozen(api), platformGetter: !!Object.getOwnPropertyDescriptor(Spicetify.Platform, 'PlayerAPI')?.get, sameObject: Spicetify.Platform?.PlayerAPI === api } : null,
        contexts: Object.fromEntries(CONTEXTS.map(([k, read]) => [k, safe(read, null) ?? null])),
        // (what Spotify tells of music videos on the song playing: to see "Switch to video" is understood)
        video: safe(() => {
          const item = playing();
          const meta = item?.metadata ?? {};
          return { mediaType: item?.mediaType ?? null, meta: Object.fromEntries(Object.keys(meta).filter((k) => /video|media/i.test(k)).map((k) => [k, String(meta[k]).slice(0, 80)])) };
        }, null),
      };
    },
    playedReport: () => ({ pressed: playedHow + shuffledHow + (after ? `; places played after Shuffle: ${after.places.join(', ') || 'none yet'} of ${after.order.length}, repeat ${nowPlaying().repeat}${after.lined.some(Boolean) ? `; at each: ${after.lined.filter(Boolean).join(' | ')}` : ''}` : ''), read: readHow, streams: streamsHow, recommended: recommendedHow }),
    needsReport() {
      const at = (path: string) => path.split('.').reduce((o: any, k) => o?.[k], Spicetify as any);
      const missing = NEEDS.filter(([path]) => typeof safe(() => at(path), null) !== 'function').map(([path, what]) => `${path} (${what})`);
      // (Undo and Play next go by the queue's own ids: they must be there, and each its own)
      const q = safe(queue, { queued: [], nextFrom: [] });
      const uids = q.queued.map((e) => e.uid).filter(Boolean);
      const api = safe(() => Spicetify.Platform?.PlayerAPI, null);
      const ways = new Set<string>();
      for (let p = api; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (/queue/i.test(k)) ways.add(k);
      return { missing, queue: `${q.queued.length} queued (${new Set(uids).size} with an id of their own), ${q.nextFrom.length} after; ways: ${[...ways].sort().join(', ') || 'none'}` };
    },
    panelReport() {
      // every method an object offers, its prototypes' too (Spotify's APIs are classes)
      const ways = (o: any): string[] => {
        const names = new Set<string>();
        for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor' && safe(() => typeof o[k] === 'function', false)) names.add(k);
        return [...names].sort();
      };
      const api = Spicetify.Platform?.PanelAPI;
      const panel = (Spicetify as any).Panel;
      const state = (o: any) => safe(() => JSON.parse(JSON.stringify(o ?? null, (_k, v) => (typeof v === 'object' && v && Object.keys(v).length > 30 ? '[big]' : v))), '?');
      return {
        reservedIds: safe(() => Spicetify._reservedPanelIds ?? null, null),
        panelAPI: api ? { ways: ways(api), state: state(safe(() => api.getState?.() ?? api.state ?? api._state, null)) } : null,
        spicetifyPanel: panel ? { keys: Object.keys(panel).sort(), current: state(safe(() => panel.currentPanel, null)) } : null,
      };
    },
    // Spotify's own skips and seeks go through PlayerAPI.skipToNext, skipToPrevious and seekTo (Player.next and the
    // rest too): wrapped as play is, and put on again likewise.
    guardSkips(allow) {
      const KINDS: [string, SkipKind][] = [
        ['skipToNext', 'next'],
        ['skipToPrevious', 'previous'],
        ['seekTo', 'seek'],
      ];
      const on = new Map<string, { api: any; original: any; wrapped: any }>();
      const put = () => {
        const api = safe(() => Spicetify.Platform?.PlayerAPI, null);
        if (!api) return;
        for (const [name, kind] of KINDS) {
          const was = on.get(name);
          if (typeof api[name] !== 'function' || (was && was.api === api && api[name] === was.wrapped)) continue;
          const original = api[name];
          const wrapped = function (this: unknown, ...args: any[]) {
            if (!safe(() => allow(kind), true)) return Promise.resolve();
            return original.apply(this, args);
          };
          try {
            api[name] = wrapped;
            on.set(name, { api, original, wrapped });
          } catch {
            // (a frozen API: the lock's watching still holds)
          }
        }
      };
      put();
      const again = every(put, 2000, { unseen: true });
      return () => {
        again();
        for (const [name, w] of on) if (w.api[name] === w.wrapped) w.api[name] = w.original;
        on.clear();
      };
    },
    // (put on again whenever Spotify has put its own back, or the API object has been replaced)
    guardPlays(allow) {
      let on: { api: any; original: any; wrapped: any } | null = null;
      const put = () => {
        const api = safe(() => Spicetify.Platform?.PlayerAPI, null);
        if (typeof api?.play !== 'function' || (on && on.api === api && api.play === on.wrapped)) return;
        const original = api.play;
        const wrapped = function (this: unknown, ...args: any[]) {
          const play = { contextUri: args[0]?.uri ? recordFor(args[0].uri) : null, songUri: args[2]?.skipTo?.uri ?? null };
          if (!dealing && !safe(() => allow(play), true)) return Promise.resolve();
          return original.apply(this, args);
        };
        try {
          api.play = wrapped;
          on = { api, original, wrapped };
        } catch {
          // (a frozen API: the lock's watching still holds)
        }
      };
      put();
      const again = every(put, 2000, { unseen: true });
      return () => {
        again();
        if (on && on.api.play === on.wrapped) on.api.play = on.original;
        on = null;
      };
    },
    async playAlbum(uri, fromSongUri, copy = 0) {
      let skipTo: { uri: string; index?: number } | undefined;
      if (fromSongUri) {
        skipTo = { uri: fromSongUri };
        let index = placeIn(uri, fromSongUri, copy);
        const remembered = index >= 0;
        if (index < 0) {
          // (reading it takes its order down; when it can't be read: the uri alone)
          await (uri.startsWith('spotify:playlist:') ? this.playlist(uri) : this.album(uri)).catch(() => {});
          index = placeIn(uri, fromSongUri, copy);
        }
        if (index >= 0) skipTo.index = index;
        const mine = ++pressed;
        const before = playing()?.uri;
        playedHow = `place ${index}${remembered ? ' (remembered)' : ''} in ${uri.split(':')[1]}`;
        await Player.playUri(uri, {}, { skipTo });
        void rightSong(uri, fromSongUri, copy, index, before, () => mine === pressed).catch(() => {});
        return;
      }
      ++pressed;
      await Player.playUri(uri, {}, skipTo ? { skipTo } : {});
    },
    async playShuffled(uri, { asSpotify = false } = {}) {
      // (Spotify keeps Shuffle for each record: turned on while another plays, it would be that one's. Then once this one
      // does, below; and there too when it's refused, on Spotify's own radio)
      if (!asSpotify && contextOf() === uri) await this.setShuffle(true).catch(() => {});
      if (!orders.has(uri)) await (uri.startsWith('spotify:playlist:') ? this.playlist(uri) : this.album(uri)).catch(() => {});
      const order = orders.get(uri)?.uris ?? [];
      const others = order.filter((u) => u !== playing()?.uri);
      const first = others[Math.floor(Math.random() * others.length)];
      const before = playing()?.uri;
      // (from one of its songs: with none said, Spotify began some at their first, shuffle on or not)
      follow(uri, order);
      // (the press the next line makes)
      followed = pressed + 1;
      shuffledHow = '';
      await this.playAlbum(uri, first);
      const mine = pressed;
      void (async () => {
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
        const ours = () => mine === pressed;
        // (another song than before: Spotify can play a song from another of its releases, under that one's address)
        const there = () => contextOf() === uri && (!first || playing()?.uri !== before);
        for (let i = 0; i < 20 && ours() && !there(); i++) await wait(100);
        if (!ours()) return;
        // (something else was started meanwhile, or a lock refused it: left as it is)
        if (contextOf() !== uri) return void (shuffledHow += '; shuffle: not playing, left as it was');
        const started = there();
        const shuffled = () => safe(() => Player.getShuffle(), true) || smart();
        if (asSpotify) {
          // (put as Spotify has it a moment after the record began: off by then, that's how it is)
          const song = playing()?.uri;
          for (let i = 0; i < 12 && ours(); i++) await wait(100);
          if (!ours() || contextOf() !== uri) return;
          // (skipped, or another pressed in Spotify, meanwhile: that one stays)
          if (started && playing()?.uri !== song) return void (shuffledHow += '; shuffle: another song by then, left as it was');
          if (!shuffled()) {
            shuffledHow += '; shuffle: Spotify has it off for this one, from its start';
            return void (await this.playAlbum(uri, order[0]));
          }
        }
        const kept = shuffled();
        if (!kept) await this.setShuffle(true).catch(() => {});
        // (the songs to come are there a moment after the first)
        await wait(500);
        const coming = () => queue().nextFrom.map((q) => q.track.uri);
        const enough = Math.min(4, new Set(order).size - 1);
        const few = () => new Set(coming().slice(0, 12)).size < enough;
        for (let i = 0; i < 15 && ours() && started && few(); i++) await wait(100);
        if (!ours() || contextOf() !== uri) return;
        const wrong = !started ? 'the song did NOT change' : few() && coming().length ? `only ${new Set(coming()).size} songs to come` : inItsOrder(coming(), order) ? 'songs IN ORDER' : '';
        shuffledHow += `; shuffle: ${kept ? 'kept on' : 'TURNED OFF by Spotify, on again'}, ${wrong || (coming().length ? 'songs mixed' : 'the songs to come could NOT be read')}`;
        if (!wrong || order.length < 2) return;
        await deal(uri, order, started ? playing()?.uri : first);
        shuffledHow += ', mixed by nibify instead';
        // (and still only a few: it's Spotify's shuffle that goes round them. The list is mixed without it)
        const list = dealt?.from;
        await wait(700);
        for (let i = 0; i < 10 && ours() && few(); i++) await wait(100);
        if (!ours() || dealt?.from !== list || contextOf() !== uri || !few() || !coming().length) return;
        await this.setShuffle(false).catch(() => {});
        shuffledHow += `, still only ${new Set(coming()).size} to come: Spotify's shuffle turned off`;
      })().catch((e) => void (shuffledHow += `, failed: ${e?.message ?? e}`));
    },
    async playArtist(uri, from) {
      const mine = ++pressed;
      const before = playing()?.uri;
      playedHow = from ? 'a popular song in artist' : 'artist';
      await Player.playUri(uri, {}, from ? { skipTo: { uri: from.uri } } : {});
      if (!from || before === from.uri) return;
      // (an artist whose songs Spotify starts elsewhere in: that one is played from its own album instead)
      void (async () => {
        let now = before;
        for (let i = 0; i < 15 && now === before; i++) {
          await new Promise((r) => setTimeout(r, 100));
          if (mine !== pressed) return;
          now = playing()?.uri;
        }
        playedHow += now === from.uri ? ', started' : now === before ? ', nothing new started' : ', ANOTHER song started: played from its album';
        if (now && now !== before && now !== from.uri && contextOf() === uri && from.albumUri) await adapter.playAlbum(from.albumUri, from.uri);
      })().catch(() => {});
    },
    async playlists(): Promise<PlaylistRef[]> {
      const rootlist = Spicetify.Platform?.RootlistAPI;
      if (typeof rootlist?.getContents === 'function') {
        const out: PlaylistRef[] = [];
        const walk = (items: any[] = []) => {
          for (const it of items) {
            if (it?.type === 'folder') walk(it.items);
            else if (it?.type === 'playlist' && (it.isOwnedBySelf || it.isCollaborative || it.canAdd)) out.push({ uri: it.uri, name: it.name });
          }
        };
        walk((await rootlist.getContents())?.items);
        return out;
      }
      const [me, mine] = await Promise.all([web('get', '/me'), web('get', '/me/playlists?limit=50')]);
      return (mine?.items ?? [])
        .filter((p: any) => p.collaborative || p.owner?.id === me?.id)
        .map((p: any) => ({ uri: p.uri, name: p.name }));
    },
    // (as the 2D view reads them: LibraryAPI, '0' its albums and '2' its playlists, in pages)
    async shelf() {
      const L = Spicetify.Platform.LibraryAPI;
      const PAGE = 200;
      const all = async (filter: string, type: string): Promise<any[]> => {
        const items: any[] = [];
        for (let offset = 0; offset < 10_000; offset += PAGE) {
          const page = (await L.getContents({ filters: [filter], sortOrder: L.getRecentsSortOrderId?.() ?? '6', flattenTree: true, limit: PAGE, offset }))?.items ?? [];
          items.push(...page);
          if (page.length < PAGE) break;
        }
        return items.filter((i) => i?.type === type);
      };
      const one = (i: any, by: string) => ({ uri: i.uri, name: i.name ?? '', by, imageUrl: coverHttps(biggest(i.images)) });
      const [albums, playlists] = await Promise.all([all('0', 'album'), all('2', 'playlist')]);
      return {
        albums: albums.map((i) => one(i, (i.artists ?? []).map((a: any) => a.name).join(', '))),
        playlists: playlists.map((i) => one(i, i.isOwnedBySelf ? 'You' : (i.owner?.name ?? i.madeForName ?? 'Playlist'))),
      };
    },
    moods(of) {
      // (vendored compact's 2D view answers, accueil/index.js: it has what they're told by)
      return new Promise((answer) => {
        if (window.dispatchEvent(new CustomEvent('nibify:moods', { cancelable: true, detail: { of, answer } }))) answer({});
      });
    },
    async libraryTree(): Promise<LibraryNode[]> {
      // the tree as Spotify's left panel has it (RootlistAPI, as compact's 2D view reads it); which are pinned, from the
      // library itself (LibraryAPI), whose pinned ones come first
      const P = Spicetify.Platform;
      const [root, lib] = await Promise.all([P.RootlistAPI.getContents({}), P.LibraryAPI?.getContents?.({ limit: 50, flattenTree: true }).catch(() => null)]);
      const pins = new Set<string>(((lib?.items ?? []) as any[]).filter((i) => i?.pinned).map((i) => i.uri));
      const nodeOf = (it: any): LibraryNode | null =>
        it?.type === 'folder'
          ? { kind: 'folder', uri: it.uri, name: it.name ?? '', pinned: pins.has(it.uri) || !!it.pinned, items: ((it.items ?? []) as any[]).map(nodeOf).filter((n): n is LibraryNode => !!n) }
          : it?.type === 'playlist'
            ? {
                kind: 'playlist',
                uri: it.uri,
                name: it.name ?? '',
                pinned: pins.has(it.uri) || !!it.pinned,
                imageUrl: coverHttps(biggest(it.images)),
                owner: it.owner?.displayName ?? it.owner?.name ?? '',
              }
            : null;
      return ((root?.items ?? []) as any[]).map(nodeOf).filter((n): n is LibraryNode => !!n);
    },
    libraryMenu(item, at) {
      if (item.kind === 'folder') {
        // (Spotify gives no folder menu of its own to extensions: its hidden list's row for the folder, when drawn, is
        // right-clicked where the pointer is, so its menu opens there)
        const row = [...document.querySelectorAll('.main-yourLibraryX-libraryRootlist .main-useDropTarget-base')].find(
          (r) => r.querySelector('.e-101111-line-clamp, [class*="line-clamp"]')?.textContent?.trim() === item.name,
        );
        const target = row?.querySelector('[class*="list-row__row-button"], [role="button"], button') ?? row;
        if (!target) return false;
        target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, button: 2 }));
        return true;
      }
      // Spotify's own playlist menu (Spicetify.ReactComponent.PlaylistMenu), opened by its RightClickMenu at the pointer
      const { React, ReactDOM, ReactComponent: C } = Spicetify;
      if (!React || !ReactDOM || !C?.RightClickMenu || !C?.PlaylistMenu) return false;
      menuRoot?.unmount();
      menuRoot = null;
      menuHost?.remove();
      const host = (menuHost = document.createElement('div'));
      Object.assign(host.style, { position: 'fixed', left: `${at.x}px`, top: `${at.y}px`, width: '0', height: '0' });
      document.body.appendChild(host);
      const open = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, button: 2 });
      // (the menu's trigger: a point at the pointer, given Spotify's own handler, then right-clicked once drawn)
      const Point = ({ onContext, trigger }: { onContext: unknown; trigger: (el: Element | null) => void }) => {
        const own = React.useRef(null);
        React.useEffect(() => void own.current?.dispatchEvent(open), []);
        return React.createElement('span', {
          ref: (el: Element | null) => {
            own.current = el;
            trigger?.(el);
          },
          onContextMenu: onContext,
          style: { display: 'block', width: 0, height: 0 },
        });
      };
      const tree = React.createElement(C.RightClickMenu, { menu: React.createElement(C.PlaylistMenu, { uri: item.uri }) }, (_open: boolean, onContext: unknown, trigger: (el: Element | null) => void) =>
        React.createElement(Point, { onContext, trigger }),
      );
      if (ReactDOM.createRoot) (menuRoot = ReactDOM.createRoot(host)).render(tree);
      else ReactDOM.render(tree, host);
      return true;
    },
    dragLibraryItem(e, uri, name) {
      const uris = [uri].flat();
      // Spotify's own drag (Spicetify.ReactHook.DragHandler), which its queue, pages and folders take; it is a React
      // hook, so it is asked for once, inside a component, and kept. Not every Spotify and Spicetify have it: whatever
      // goes wrong with it, the drag is filled below (given up on here, a cover was dragged with nothing in it)
      try {
        const { React, ReactDOM, ReactHook } = Spicetify;
        if (!dragHandler && React && ReactDOM && typeof ReactHook?.DragHandler === 'function') {
          const host = document.createElement('div');
          host.hidden = true;
          document.body.appendChild(host);
          const Keep = () => {
            try {
              dragHandler = ReactHook.DragHandler();
            } catch {
              // (it isn't what it was: without it)
            }
            return null;
          };
          if (ReactDOM.flushSync && ReactDOM.createRoot) {
            const root = ReactDOM.createRoot(host);
            ReactDOM.flushSync(() => root.render(React.createElement(Keep)));
          } else ReactDOM.render(React.createElement(Keep), host);
        }
        dragHandler?.(e, uris, name);
      } catch {
        // (filled below)
      }
      // (what it left out: the song as the 2D view's playlists read it, and its link as Spotify's own drags have it)
      const dt = e.dataTransfer;
      if (!dt) return;
      const link = uris.map((u) => `https://open.spotify.com/${u.split(':').slice(-2).join('/')}`).join('\n');
      if (uris.every((u) => /^spotify:(track|episode):/.test(u)) && !dt.getData('text/x-spotify-tracks')) dt.setData('text/x-spotify-tracks', uris.join('\n'));
      if (!dt.getData('text/uri-list')) dt.setData('text/uri-list', link);
      if (!dt.getData('text/plain')) dt.setData('text/plain', link);
    },
    onPlaylistChange(cb) {
      // Told apart from what was only read: Spotify's own word where it gives one (PlaylistAPI's events), and every call
      // here that changes a playlist, once it's done. Several at once (a song at a time) are said once.
      const CHANGES = ['add', 'remove', 'move', 'insert', 'applyModification'];
      const waiting = new Map<string, ReturnType<typeof setTimeout>>();
      const say = (what: unknown) => {
        const uri = typeof what === 'string' ? what : (what as any)?.uri;
        if (typeof uri !== 'string' || !uri.includes(':playlist:')) return;
        clearTimeout(waiting.get(uri));
        waiting.set(uri, setTimeout(() => (waiting.delete(uri), cb(uri)), 150));
      };
      const heard = (e: any) => say(e?.data?.uri ?? e?.data?.playlistUri ?? e?.uri);
      let off = () => {};
      let on: any = null;
      const put = () => {
        const api = safe(() => Spicetify.Platform?.PlaylistAPI, null);
        if (!api || api === on) return;
        off();
        on = api;
        const undo: (() => void)[] = [];
        for (const k of CHANGES) {
          const original = api[k];
          if (typeof original !== 'function') continue;
          const own = Object.prototype.hasOwnProperty.call(api, k);
          const wrapped = function (this: unknown, ...args: any[]) {
            const done = original.apply(this, args);
            Promise.resolve(done).then(() => say(args[0]), () => {});
            return done;
          };
          try {
            api[k] = wrapped;
          } catch {
            continue; // (a frozen API: Spotify's own events still say it)
          }
          undo.push(() => {
            if (api[k] !== wrapped) return;
            if (own) api[k] = original;
            else delete api[k];
          });
        }
        const events = safe(() => api.getEvents?.(), null);
        for (const name of ['operation_complete', 'update']) {
          safe(() => events?.addListener?.(name, heard), null);
          undo.push(() => safe(() => events?.removeListener?.(name, heard), null));
        }
        off = () => undo.forEach((u) => u());
      };
      put();
      const again = every(put, 5000, { unseen: true });
      return () => {
        again();
        waiting.forEach((t) => clearTimeout(t));
        off();
      };
    },
    async moveToFolder(uri, folderUri) {
      // RootlistAPI.move doesn't throw when it fails (it only sends an event): looked for afterwards, as compact's does
      const R = Spicetify.Platform.RootlistAPI;
      await R.move([{ uri }], { after: { uri: folderUri } });
      const find = (items: any[] = []): any => {
        for (const i of items) {
          if (i?.uri === folderUri) return i;
          const f = find(i?.items);
          if (f) return f;
        }
      };
      const inside = (items: any[] = []): boolean => items.some((i) => i?.uri === uri || inside(i?.items));
      if (!inside(find((await R.getContents({}))?.items)?.items)) throw new Error('Spotify refused the move');
    },
    rememberPlaces: async (uris) => rememberPlaces(Spicetify.Platform.RootlistAPI, uris),
    async makePlaylist(name) {
      const R = Spicetify.Platform.RootlistAPI;
      const all = async () => {
        const out: any[] = [];
        const walk = (items: any[] = []) => items.forEach((i) => (i?.type === 'playlist' && out.push(i), i?.items && walk(i.items)));
        walk((await R.getContents({}))?.items);
        return out;
      };
      const had = new Set((await all()).map((p) => p.uri));
      const made: any = await R.createPlaylist(name, { before: 'start' });
      library = null;
      // (what it comes to isn't the same in every Spotify: found in the library, which may take a moment to have it)
      const uri = typeof made === 'string' ? made : made?.uri;
      if (/^spotify:playlist:/.test(uri ?? '')) return { uri, name };
      for (let i = 0; i < 12; i++) {
        const found = (await all()).find((p) => !had.has(p.uri) && p.name === name);
        if (found) return { uri: found.uri, name };
        await new Promise((r) => setTimeout(r, 250));
      }
      throw new Error("the new playlist isn't in the library");
    },
    async addToPlaylist(playlistUri, uris) {
      const P = safe(() => Spicetify.Platform.PlaylistAPI, null);
      const had = typeof P?.remove === 'function' ? await Promise.resolve(safe(() => P.getContents(playlistUri, { limit: 1 }), null)).catch(() => null) : null;
      try {
        await Spicetify.Platform.PlaylistAPI.add(playlistUri, uris, { after: 'end' });
      } catch {
        await web('post', `/playlists/${playlistUri.split(':').pop()}/tracks`, { uris });
      }
      return typeof had?.totalLength === 'number' ? had.totalLength : null;
    },
    async takeBack(playlistUri, uris, from) {
      const P = Spicetify.Platform.PlaylistAPI;
      const r = await P.getContents(playlistUri, { offset: from, limit: uris.length + 50 });
      const past: any[] = r?.items ?? [];
      // (more than there can be past there: it was read from the top, and the same song further up isn't ours to take)
      if (typeof r?.totalLength !== 'number' || past.length > r.totalLength - from) throw new Error("can't tell which were added");
      const ours = past.filter((i) => i?.uid && uris.includes(i.uri)).map(({ uri, uid }) => ({ uri, uid }));
      if (!ours.length) throw new Error('not there any more');
      await P.remove(playlistUri, ours);
    },
    async removeFromPlaylist(playlistUri, songs) {
      const rows = songs.map(({ uri, uid }) => ({ uri, uid }));
      if (!rows.length || rows.some((r) => !r.uid)) throw new Error("can't tell which rows they are");
      await Spicetify.Platform.PlaylistAPI.remove(playlistUri, rows);
    },
    async putBack(playlistUri, places) {
      const P = Spicetify.Platform.PlaylistAPI;
      for (const { songs, after } of places) {
        const uris = songs.map((s) => s.uri);
        // (its neighbour gone meanwhile, or a Spotify that won't put songs there: better at the end than not at all)
        const there = after ? (after.uid ? { after: { uri: after.uri, uid: after.uid } } : { after: 'end' }) : { before: 'start' };
        try {
          await P.add(playlistUri, uris, there);
        } catch {
          await P.add(playlistUri, uris, { after: 'end' });
        }
      }
    },
    async moveInPlaylist(playlistUri, songs, after) {
      const rows = songs.map(({ uri, uid }) => ({ uri, uid }));
      if (!rows.length || rows.some((r) => !r.uid) || (after && !after.uid)) throw new Error("can't tell which rows they are");
      await Spicetify.Platform.PlaylistAPI.move(playlistUri, rows, after ? { after: { uri: after.uri, uid: after.uid } } : { before: 'start' });
    },
    // (the service Moods reads its songs from too)
    async tempo(uri) {
      const id = /^spotify:track:(\w+)$/.exec(uri)?.[1];
      if (!id) return null;
      const token = Spicetify.Platform?.AuthorizationAPI?.getState?.()?.token?.accessToken;
      if (!token) throw new Error('tempo: no token');
      const r = await fetch(`https://spclient.wg.spotify.com/audio-attributes/v1/audio-features?ids=${id}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`tempo: HTTP ${r.status}`);
      const bpm = Number((await r.json())?.audio_features?.[0]?.tempo);
      return bpm > 0 ? bpm : null;
    },
    async lyrics(track) {
      if (lyricsSeen.has(track.uri)) return lyricsSeen.get(track.uri)!;
      // the source of Spotify's own Lyrics view, as compact's full-screen app asked it: 404 means none for this song
      const id = track.uri.split(':')[2];
      const token = Spicetify.Platform?.AuthorizationAPI?.getState?.()?.token?.accessToken;
      if (!id || !track.uri.startsWith('spotify:track:')) return null;
      // (not signed in yet, just after a start: that's not a song without words)
      if (!token) throw new Error('lyrics: no token');
      const r = await fetch(
        `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}/image/${encodeURIComponent(track.coverUrl ?? '')}?format=json&vocalRemoval=false&market=from_token`,
        { headers: { Authorization: `Bearer ${token}`, 'app-platform': 'WebPlayer' } },
      );
      if (r.status !== 404 && !r.ok) throw new Error(`lyrics: HTTP ${r.status}`);
      const lyrics = r.status === 404 ? null : readLyrics(await r.json());
      lyricsSeen.set(track.uri, lyrics);
      if (lyricsSeen.size > 40) lyricsSeen.delete(lyricsSeen.keys().next().value!);
      return lyrics;
    },
    onFullScreenButton(cb) {
      // caught before Spotify's own handler (capture, on document), found by test id and place rather than by their
      // translated labels: the bottom bar's full screen, and the Now Playing panel header's last button (Expand)
      const BUTTONS = [
        '.Root__now-playing-bar button[data-testid="fullscreen-mode-button"]',
        '.main-nowPlayingView-headerButtonWrapper > button:last-of-type',
        'button[aria-label="Expand Now Playing view"]',
      ].join(', ');
      const click = (e: MouseEvent) => {
        if (!(e.target as Element | null)?.closest?.(BUTTONS)) return;
        // (in Spotify's own big view that place is its way out)
        if (bigViewUp() || isExpanding()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        cb();
      };
      document.addEventListener('click', click, true);
      return () => document.removeEventListener('click', click, true);
    },

    location: () => History.location?.pathname ?? '/',
    // (nibify's own way to a page goes round its own guard)
    navigate: (path) => (pagesAsk && History.push === pagesAsk.wrapped ? pagesAsk.original.call(History, path) : History.push(path)),
    guardPages(allow) {
      const put = () => {
        if (typeof History.push !== 'function' || History.push === pagesAsk?.wrapped) return;
        const original = History.push;
        const wrapped = function (this: unknown, to: any, ...rest: any[]) {
          const path = typeof to === 'string' ? to : to?.pathname;
          if (typeof path === 'string' && !safe(() => allow(path), true)) return;
          return original.call(this ?? History, to, ...rest);
        };
        try {
          History.push = wrapped;
          pagesAsk = { original, wrapped };
        } catch {
          // (a frozen history: links are still heard as they're pressed)
        }
      };
      put();
      return () => {
        if (pagesAsk && History.push === pagesAsk.wrapped) History.push = pagesAsk.original;
        pagesAsk = null;
      };
    },
    guardSteps(allow) {
      if (stepsAsk) return () => {};
      const kept: Record<string, any> = {};
      const wrap = (name: 'go' | 'goBack' | 'goForward' | 'back' | 'forward', way: (n: unknown) => number) => {
        const original = History[name];
        if (typeof original !== 'function') return;
        const wrapped = function (this: unknown, ...a: unknown[]) {
          const steps = way(a[0]);
          if (steps && !going && !safe(() => allow(steps < 0 ? -1 : 1), true)) return;
          return own(() => original.apply(this ?? History, a));
        };
        try {
          History[name] = wrapped;
          kept[name] = { original, wrapped };
        } catch {
          // (a frozen history: its buttons are heard as they're pressed)
        }
      };
      wrap('go', (n) => Number(n) || 0);
      for (const name of ['goBack', 'back'] as const) wrap(name, () => -1);
      for (const name of ['goForward', 'forward'] as const) wrap(name, () => 1);
      stepsAsk = kept;
      return () => {
        for (const [name, { original, wrapped }] of Object.entries(kept)) if (History[name] === wrapped) History[name] = original;
        stepsAsk = null;
      };
    },
    // (nibify's own way back goes round its own guard)
    back: () => own(() => History.goBack()),
    // (Spotify's history is the browser's kind, which goes back several at once; else one at a time)
    backBy: (steps) => {
      if (steps < 1) return;
      own(() => {
        if (typeof History.go === 'function') History.go(-steps);
        else for (let i = 0; i < steps; i++) History.goBack();
      });
    },
    replace: (path) => History.replace(path),
    onNavigate(cb) {
      // History.listen hands over a location (or, in some versions, { location }).
      const pathIn = (arg: any) => (arg?.location ?? arg)?.pathname;
      // (heard before anyone's: one of them may send you on, and the rest then hear of the second page first)
      hearing ??= History.listen((arg: any, action: unknown) => {
        latest = pathIn(arg);
        const a = arg?.action ?? action ?? History.action;
        if (a !== 'REPLACE') wentBack = a ? a === 'POP' : undefined;
      });
      return History.listen((arg: any) => {
        const path = pathIn(arg);
        // (one that isn't the latest was sent on from already)
        if (typeof path === 'string' && path === latest) cb(path, wentBack);
      });
    },

    showNowPlayingPanel() {
      // Spotify's own panel API, where this Spotify has it; otherwise the bottom bar's Now Playing toggle
      // (hidden by the theme, still clickable). Only called while the panel is closed, so a toggle opens it.
      const api = Spicetify.Platform?.PanelAPI;
      const ids = Spicetify._reservedPanelIds;
      const id = ids?.NowPlayingView ?? ids?.NowPlaying;
      if (typeof api?.openPanel === 'function' && id !== undefined) {
        try {
          api.openPanel(id);
          return;
        } catch {
          // fall through to the button
        }
      }
      document.querySelector<HTMLButtonElement>('button[data-testid="control-button-npv"]')?.click();
    },

    version() {
      return String(Spicetify.Platform?.version ?? '?');
    },

    async copy(text) {
      const api = Spicetify.Platform?.ClipboardAPI;
      if (api?.copy) await api.copy(text);
      else await navigator.clipboard.writeText(text);
    },

    stored(key) {
      try {
        return Spicetify.LocalStorage?.get(key) ?? null;
      } catch {
        return null;
      }
    },
    store(key, value) {
      try {
        Spicetify.LocalStorage?.set(key, value);
      } catch {
        // (no storage: it just won't be remembered)
      }
    },
  };
  return adapter;
}

/** Spotify's color-lyrics answer, as nibify's lyrics: line-synced or not, blank lines kept as pauses. */
export function readLyrics(json: any): Lyrics | null {
  const l = json?.lyrics;
  const lines = Array.isArray(l?.lines) ? l.lines : [];
  if (!lines.length) return null;
  const synced = l.syncType === 'LINE_SYNCED';
  return {
    synced,
    provider: typeof l.providerDisplayName === 'string' ? l.providerDisplayName : '',
    lines: lines.map((x: any) => ({ ms: synced ? Number(x.startTimeMs) || 0 : 0, text: String(x.words ?? '').replace(/^♪$/, '').trim() })),
  };
}
