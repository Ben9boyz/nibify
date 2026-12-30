// An in-memory Spotify for tests: a player with a context, a queue, a volume, likes, devices, playlists and a page
// history. It follows Spotify's habits where tests can see them (previous restarts a song after 3 s, the end of a
// context pauses unless repeat is on, next skips even on repeat-one, queued songs play before the context goes on).
import type { Album, ArtistInfo, Discography, LibraryNode, Lyrics, Device, NowPlaying, PlaylistRef, Queue, QueueEntry, Repeat, SpotifyAdapter, Track, Unsubscribe } from './adapter';

export interface FakeSpotify extends SpotifyAdapter {
  /** what was put on the clipboard, in order */
  copied: string[];
  /** A play started in Spotify's own window on this computer: guarded. With `index`, a song pressed; without, the
   *  album's or playlist's own play button. */
  playFromSpotify(tracks: Track[], contextUri: string | null, index?: number): boolean;
  /** Starts playing `tracks` (the context `contextUri`) from `index`. */
  play(tracks: Track[], contextUri: string | null, index?: number): void;
  /** Every history entry, oldest first. */
  /** Spotify opens a page by itself, as a card or a menu of its does */
  spotifyOpens(path: string): void;
  /** Spotify goes a page back or forward by itself, by its keys or the mouse's */
  spotifySteps(way: -1 | 1): void;
  pages(): string[];
  /** How many times the Now Playing panel was asked for. */
  panelRequests(): number;
  /** What a playlist holds (uris). */
  playlistUris(uri: string): string[];
  /** Presses Spotify's own full-screen button (the hidden bottom bar's). */
  pressFullScreen(): void;
  /** The song playing plays on to `ms` into it (time passing, not a seek: nothing guards it). */
  playTo(ms: number): void;
  /** The song playing plays out to its end, and Spotify goes on as it does (no skip: nothing guards it). */
  songEnds(): void;
}

export function fakeTrack(name: string, albumUri = 'spotify:album:fake', ms = 180_000): Track {
  const id = name.toLowerCase().replace(/\W+/g, '-');
  return {
    uri: `spotify:track:${id}`,
    name,
    artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }],
    album: { name: 'Fake Album', uri: albumUri },
    durationMs: ms,
    coverUrl: null,
  };
}

const RESTART_AFTER_MS = 3_000;

export function createFakeSpotify(
  opts: { start?: string; catalog?: Track[]; albums?: Album[]; artists?: ArtistInfo[]; discographies?: Discography[]; playlists?: { uri: string; name: string; songs: (Track & { addedAt?: number })[] }[]; stored?: Record<string, string>; lyrics?: Record<string, Lyrics | null | 'fails'>; library?: LibraryNode[]; streams?: Record<string, number>; recommended?: Track[] | 'fails'; radio?: Track[]; tempos?: Record<string, number>; cant?: NowPlaying['cant'] } = {},
): FakeSpotify {
  const artists = new Map<string, ArtistInfo>((opts.artists ?? []).map((a) => [a.uri, a]));
  const copied: string[] = [];
  const albums = new Map<string, Album>((opts.albums ?? []).map((a) => [a.uri, a]));
  let tracks: Track[] = [];
  let index = -1;
  /** a queued song playing now (the context waits at `index`) */
  let fromQueue: Track | null = null;
  let queued: QueueEntry[] = [];
  let uids = 0;
  const known = new Map<string, Track>((opts.catalog ?? []).map((t) => [t.uri, t]));
  const liked = new Set<string>();
  const state: Omit<NowPlaying, 'track' | 'liked'> = {
    contextUri: null,
    positionMs: 0,
    paused: true,
    shuffle: false,
    repeat: 'off',
    volume: 0.5,
    muted: false,
  };
  const history = [opts.start ?? '/'];
  let panelRequests = 0;
  const storage = new Map<string, string>(Object.entries(opts.stored ?? {}));
  const fullScreenButton = new Set<() => void>();
  let library = opts.library;
  const devices: Device[] = [
    { id: 'pc', name: 'This computer', type: 'computer', active: true },
    { id: 'kitchen', name: 'Kitchen', type: 'speaker', active: false },
  ];
  const playlists = new Map<string, { name: string; uris: string[]; uids?: string[]; theirs?: boolean }>([
    ['spotify:playlist:rainy', { name: 'Rainy days', uris: [] }],
    ['spotify:playlist:road', { name: 'Road trip', uris: [] }],
  ]);
  /** a playlist's rows, each with an id that stays its own as others come and go */
  const rowsOf = (uri: string): { uri: string; uid: string }[] => {
    const p = playlists.get(uri);
    if (!p) return [];
    const ids = (p.uids ??= []);
    ids.length = Math.min(ids.length, p.uris.length);
    while (ids.length < p.uris.length) ids.push(`row${ids.length}`);
    return p.uris.map((u, i) => ({ uri: u, uid: ids[i]! }));
  };
  const setRows = (uri: string, rows: { uri: string; uid: string }[]) => {
    const p = playlists.get(uri)!;
    p.uris.splice(0, p.uris.length, ...rows.map((r) => r.uri));
    p.uids = rows.map((r) => r.uid);
    listeners.playlist.forEach((cb) => cb(uri));
  };
  const added = new Map<string, number>();
  for (const p of opts.playlists ?? []) {
    p.songs.forEach(({ addedAt, ...t }) => {
      known.set(t.uri, t);
      if (addedAt !== undefined) added.set(`${p.uri} ${t.uri}`, addedAt);
    });
    playlists.set(p.uri, { name: p.name, uris: p.songs.map((t) => t.uri) });
  }

  const listeners = {
    song: new Set<(n: NowPlaying) => void>(),
    playpause: new Set<(n: NowPlaying) => void>(),
    queue: new Set<(q: Queue) => void>(),
    nav: new Set<(p: string, back?: boolean) => void>(),
    playlist: new Set<(uri: string) => void>(),
    library: new Set<() => void>(),
  };
  const on = <T>(set: Set<T>, cb: T): Unsubscribe => {
    set.add(cb);
    return () => set.delete(cb);
  };

  const current = () => fromQueue ?? tracks[index] ?? null;
  const nowPlaying = (): NowPlaying => {
    const track = current();
    return { ...state, ...(opts.cant ? { cant: opts.cant } : {}), track, liked: !!track && liked.has(track.uri) };
  };
  const queue = (): Queue => ({
    queued: queued.map((e) => ({ ...e })),
    nextFrom: tracks.slice(index + 1).map((track, i) => ({ uid: `ctx-${index + 1 + i}`, track })),
  });
  const emit = (set: Set<(n: NowPlaying) => void>) => set.forEach((cb) => cb(nowPlaying()));
  const emitQueue = () => listeners.queue.forEach((cb) => cb(queue()));
  const go = (to: number) => {
    index = to;
    fromQueue = null;
    state.positionMs = 0;
    emit(listeners.song);
    emitQueue();
  };
  const playQueued = () => {
    fromQueue = queued.shift()!.track;
    state.positionMs = 0;
    emit(listeners.song);
    emitQueue();
  };
  const setPaused = (paused: boolean) => {
    if (state.paused === paused) return;
    state.paused = paused;
    emit(listeners.playpause);
  };
  let wentBack = false;
  let stepsAllowed: (way: -1 | 1) => boolean = () => true;
  let pagesAllowed: (path: string) => boolean = () => true;
  // (as Spotify's: a listener may send you on, and the others hear of that page, not of this one)
  const arrived = (path: string) => listeners.nav.forEach((cb) => history[history.length - 1] === path && cb(path, wentBack));
  const visit = (path: string, replace: boolean) => {
    if (replace) history[history.length - 1] = path;
    else history.push(path);
    if (!replace) wentBack = false;
    arrived(path);
  };
  const knownTracks = () => known.values();
  const trackOf = (uri: string): Track => known.get(uri) ?? { ...fakeTrack(uri.split(':').pop() ?? uri), uri };
  const next = () => {
    if (!tracks.length && !queued.length) return;
    // Pressing next skips even on repeat-one; Spotify then repeats the whole context.
    if (state.repeat === 'track') state.repeat = 'context';
    if (queued.length) return playQueued();
    if (index < tracks.length - 1) return go(index + 1);
    if (state.repeat === 'context' && tracks.length) return go(0);
    state.positionMs = 0;
    setPaused(true);
  };

  const skipGuards = new Set<(k: 'next' | 'previous' | 'seek') => boolean>();
  const skipAllowed = (k: 'next' | 'previous' | 'seek') => [...skipGuards].every((g) => g(k));
  const guards = new Set<(p: { contextUri: string | null; songUri: string | null }) => boolean>();
  const allowed = (contextUri: string | null, songUri: string | null) => [...guards].every((g) => g({ contextUri, songUri }));

  return {
    playFromSpotify(list, contextUri, from) {
      // (with `from`, a song pressed; without, the whole thing's play button)
      if (!allowed(contextUri, from === undefined ? null : (list[from]?.uri ?? null))) return false;
      this.play(list, contextUri, from ?? 0);
      return true;
    },
    guardPlays(allow) {
      return on(guards, allow);
    },
    guardSkips(allow) {
      return on(skipGuards, allow);
    },
    play(list, contextUri, from = 0) {
      tracks = list;
      list.forEach((t) => known.set(t.uri, t));
      state.contextUri = contextUri;
      go(from);
      setPaused(false);
    },
    pages: () => [...history],
    panelRequests: () => panelRequests,
    playlistUris: (uri) => [...(playlists.get(uri)?.uris ?? [])],
    pressFullScreen: () => fullScreenButton.forEach((cb) => cb()),

    nowPlaying,
    onSongChange: (cb) => on(listeners.song, cb),
    onPlayPause: (cb) => on(listeners.playpause, cb),

    togglePlay: () => setPaused(!state.paused),
    next: () => {
      if (skipAllowed('next')) next();
    },
    playTo(ms) {
      state.positionMs = Math.min(Math.max(0, ms), current()?.durationMs ?? 0);
    },
    songEnds() {
      const t = current();
      if (!t) return;
      state.positionMs = t.durationMs;
      if (state.repeat === 'track') {
        state.positionMs = 0;
        return emit(listeners.song);
      }
      next();
    },
    previous() {
      if (!current() || !skipAllowed('previous')) return;
      if (state.positionMs > RESTART_AFTER_MS || (index <= 0 && !fromQueue)) return go(Math.max(index, 0));
      // (from a queued song, back to the context song before it)
      go(fromQueue ? index : index - 1);
    },
    seek(ms) {
      if (!skipAllowed('seek')) return;
      const length = current()?.durationMs ?? 0;
      state.positionMs = Math.min(Math.max(0, ms), length);
    },
    async setShuffle(on: boolean) {
      if (opts.cant?.shuffle) throw new Error('shuffle stayed as it was');
      state.shuffle = on;
      delete state.smart;
    },
    async cycleShuffle() {
      if (state.shuffle && !state.smart && state.contextUri?.startsWith('spotify:playlist:')) await this.smartShuffle();
      else await this.setShuffle(!state.shuffle);
    },
    async smartShuffle() {
      state.shuffle = state.smart = true;
      return true;
    },
    async setRepeat(mode: Repeat) {
      state.repeat = mode;
    },
    setVolume(volume) {
      state.volume = Math.min(Math.max(0, volume), 1);
    },
    toggleMute() {
      state.muted = !state.muted;
    },
    async setLiked(uri, on) {
      if (on) liked.add(uri);
      else liked.delete(uri);
      listeners.library.forEach((cb) => cb());
    },
    inLibrary: async (uris) => uris.map((u) => liked.has(u)),
    onLibraryChange: (cb) => on(listeners.library, cb),
    newestLiked: async (most) => [...liked].reverse().slice(0, most),

    queue,
    onQueueChange: (cb) => on(listeners.queue, cb),
    async addToQueue(uris) {
      queued = [...queued, ...uris.map((uri) => ({ uid: `q${++uids}`, track: trackOf(uri) }))];
      emitQueue();
    },
    async removeFromQueue(uid) {
      queued = queued.filter((e) => ![uid].flat().includes(e.uid));
      emitQueue();
    },
    async moveInQueue(uid, to) {
      const uids = new Set([uid].flat());
      const list = queued.filter((e) => !uids.has(e.uid));
      list.splice(Math.max(0, Math.min(to, list.length)), 0, ...queued.filter((e) => uids.has(e.uid)));
      queued = list;
      emitQueue();
    },
    async jumpTo(uid) {
      const at = queued.findIndex((e) => e.uid === uid);
      if (at >= 0) {
        queued = queued.slice(at);
        return playQueued();
      }
      const ctx = /^ctx-(\d+)$/.exec(uid);
      // (what's queued goes: it was before it)
      if (ctx && tracks[Number(ctx[1])]) ((queued = []), go(Number(ctx[1])));
    },

    playReport() {
      return { fake: true, guards: guards.size };
    },
    playedReport: () => ({ pressed: '(none yet)', read: '(none yet)', streams: '(not asked)', recommended: '(not asked)' }),
    needsReport: () => ({ missing: [], queue: `${queued.length} queued` }),
    panelReport() {
      return { fake: true };
    },
    playingOn() {
      const d = devices.find((x) => x.active);
      return d && d.id !== 'pc' ? { ...d } : null;
    },
    playingHere() {
      return devices.find((d) => d.active)?.id === 'pc';
    },
    playsHere: () => true,
    async devices() {
      return devices.map((d) => ({ ...d }));
    },
    async transferTo(id) {
      if (!devices.some((d) => d.id === id)) return;
      for (const d of devices) d.active = d.id === id;
    },
    artist: async (uri) => artists.get(uri) ?? null,
    async album(uri) {
      const known = albums.get(uri);
      if (known) return known;
      // (else the album's songs among those it has played, in that order, on one disc)
      const songs = [...knownTracks()].filter((t) => t.album.uri === uri).map((t, i) => ({ ...t, disc: 1, n: i + 1 }));
      if (!songs.length) throw new Error(`no album ${uri}`);
      return { uri, name: songs[0]!.album.name, artists: songs[0]!.artists, coverUrl: songs[0]!.coverUrl, songs };
    },
    async playlist(uri) {
      const p = playlists.get(uri);
      if (!p) throw new Error(`no playlist ${uri}`);
      const songs = p.uris.map((u, i) => {
        const at = added.get(`${uri} ${u}`);
        return { ...trackOf(u), disc: 1, n: i + 1, uid: rowsOf(uri)[i]!.uid, ...(at !== undefined ? { addedAt: at } : {}) };
      });
      return { uri, name: p.name, artists: [], coverUrl: null, songs, editable: !p.theirs, own: !p.theirs };
    },
    albumOfSong: async (uri) => known.get(uri)?.album.uri ?? null,
    async radio() {
      if (!opts.radio) throw new Error('no radio');
      return opts.radio;
    },
    async recommended(_uri, songs, skip, most) {
      if (opts.recommended === 'fails') throw new Error('Spotify recommended nothing');
      const has = new Set([...songs.map((s) => s.uri), ...skip]);
      const found = (opts.recommended ?? []).filter((t) => !has.has(t.uri)).slice(0, most);
      found.forEach((t) => known.set(t.uri, t));
      return found;
    },
    async playlistStreams(_uri, songs) {
      return new Map(songs.flatMap((s) => (opts.streams?.[s.uri] ? [[s.uri, opts.streams[s.uri]!] as const] : [])));
    },
    async playAlbum(uri, fromSongUri, copy = 0) {
      const album = uri.startsWith('spotify:playlist:') ? await this.playlist(uri) : await this.album(uri);
      if (!allowed(uri, fromSongUri ?? null)) return;
      const ordered = [...album.songs].sort((a, b) => a.disc - b.disc || a.n - b.n);
      const places = ordered.flatMap((t, i) => (t.uri === fromSongUri ? [i] : []));
      this.play(ordered, uri, places[copy] ?? places[0] ?? 0);
    },
    async playShuffled(uri, { asSpotify = false } = {}) {
      if (!asSpotify) await this.setShuffle(true);
      await this.playAlbum(uri);
    },
    async playArtist(uri, from) {
      const songs = (opts.discographies?.find((d) => d.uri === uri)?.popular ?? []).map((s) => trackOf(s.uri));
      if (!songs.length) throw new Error(`no songs of ${uri}`);
      if (!allowed(uri, from?.uri ?? null)) return;
      this.play(songs, uri, Math.max(0, songs.findIndex((s) => s.uri === from?.uri)));
    },
    async playlists(): Promise<PlaylistRef[]> {
      return [...playlists].map(([uri, p]) => ({ uri, name: p.name }));
    },
    async makePlaylist(name) {
      const uri = `spotify:playlist:made${playlists.size}`;
      playlists.set(uri, { name, uris: [] });
      return { uri, name };
    },
    async addToPlaylist(uri, uris) {
      const list = playlists.get(uri)?.uris;
      const from = list?.length ?? null;
      list?.push(...uris);
      listeners.playlist.forEach((cb) => cb(uri));
      return from;
    },
    async removeFromPlaylist(uri, songs) {
      const rows = rowsOf(uri);
      if (!rows.length || !songs.length || songs.some((s) => !rows.some((r) => r.uid === s.uid))) throw new Error('not there');
      setRows(uri, rows.filter((r) => !songs.some((s) => s.uid === r.uid)));
    },
    async putBack(uri, places) {
      for (const { songs, after } of places) {
        const rows = rowsOf(uri);
        rows.splice(after ? rows.findIndex((r) => r.uid === after.uid) + 1 : 0, 0, ...songs.map((s) => ({ uri: s.uri, uid: `back${++uids}` })));
        setRows(uri, rows);
      }
    },
    async moveInPlaylist(uri, songs, after) {
      const rows = rowsOf(uri).filter((r) => !songs.some((s) => s.uid === r.uid));
      if (after && !rows.some((r) => r.uid === after.uid)) throw new Error('not there');
      rows.splice(after ? rows.findIndex((r) => r.uid === after.uid) + 1 : 0, 0, ...songs.map(({ uri, uid }) => ({ uri, uid: uid! })));
      setRows(uri, rows);
    },
    async takeBack(uri, uris, from) {
      const list = playlists.get(uri)?.uris;
      if (!list?.slice(from).some((u) => uris.includes(u))) throw new Error('not there');
      list.splice(from, list.length, ...list.slice(from).filter((u) => !uris.includes(u)));
      listeners.playlist.forEach((cb) => cb(uri));
    },
    onPlaylistChange: (cb) => on(listeners.playlist, cb),
    async discography(uri) {
      const known = opts.discographies?.find((d) => d.uri === uri);
      if (!known) throw new Error(`no discography ${uri}`);
      return known;
    },
    async shelf() {
      return {
        albums: (opts.albums ?? []).map((a) => ({ uri: a.uri, name: a.name, by: a.artists.map((x) => x.name).join(', '), imageUrl: a.coverUrl })),
        playlists: [...playlists].map(([uri, p]) => ({ uri, name: p.name, by: 'You', imageUrl: null })),
      };
    },
    async moods(of) {
      const items = JSON.parse(storage.get('accueil:moods') ?? '{}').items ?? {};
      return Object.fromEntries(of.filter((r) => r.uri in items).map((r) => [r.uri, items[r.uri]]));
    },
    async libraryTree() {
      return library ?? [...playlists].map(([uri, p]): LibraryNode => ({ kind: 'playlist', uri, name: p.name, pinned: false, imageUrl: null, owner: 'you' }));
    },
    libraryMenu() {
      return true;
    },
    dragLibraryItem(e, uri) {
      const uris = [uri].flat();
      if (uris.every((u) => /:(track|episode):/.test(u))) e.dataTransfer?.setData?.('text/x-spotify-tracks', uris.join('\n'));
      e.dataTransfer?.setData?.('text/uri-list', uris.map((u) => `https://open.spotify.com/${u.split(':').slice(-2).join('/')}`).join('\n'));
    },
    async moveToFolder(uri, folderUri) {
      if (!library) throw new Error('no library');
      let taken: LibraryNode | undefined;
      const without = (ns: LibraryNode[]): LibraryNode[] =>
        ns.filter((n) => (n.uri === uri ? ((taken = n), false) : true)).map((n) => (n.kind === 'folder' ? { ...n, items: without(n.items) } : n));
      const rest = without(library);
      if (!taken) throw new Error(`no ${uri}`);
      const into = (ns: LibraryNode[]): LibraryNode[] => ns.map((n) => (n.kind !== 'folder' ? n : n.uri === folderUri ? { ...n, items: [taken!, ...n.items] } : { ...n, items: into(n.items) }));
      library = into(rest);
    },
    async rememberPlaces() {
      const was = library;
      return async () => void (library = was);
    },
    async tempo(uri) {
      return opts.tempos?.[uri] ?? null;
    },
    async lyrics(track) {
      // (songs not listed have none)
      const l = opts.lyrics?.[track.uri] ?? null;
      if (l === 'fails') throw new Error('Spotify did not answer');
      return l;
    },
    onFullScreenButton(cb) {
      fullScreenButton.add(cb);
      return () => fullScreenButton.delete(cb);
    },

    location: () => history[history.length - 1]!,
    navigate: (path) => visit(path, false),
    guardPages(allow) {
      pagesAllowed = allow;
      return () => (pagesAllowed = () => true);
    },
    guardSteps(allow) {
      stepsAllowed = allow;
      return () => (stepsAllowed = () => true);
    },
    spotifySteps(way) {
      if (stepsAllowed(way) && way < 0) this.back();
    },
    spotifyOpens: (path) => pagesAllowed(path) && visit(path, false),
    back() {
      if (history.length < 2) return;
      history.pop();
      wentBack = true;
      arrived(history[history.length - 1]!);
    },
    backBy(steps) {
      const n = Math.min(Math.max(0, Math.floor(steps)), history.length - 1);
      if (!n) return;
      history.splice(history.length - n, n);
      wentBack = true;
      arrived(history[history.length - 1]!);
    },
    replace: (path) => visit(path, true),
    onNavigate: (cb) => on(listeners.nav, cb),

    showNowPlayingPanel() {
      panelRequests++;
    },

    version: () => 'fake',
    copied,
    async copy(text) {
      copied.push(text);
    },
    stored: (key) => storage.get(key) ?? null,
    store(key, value) {
      storage.set(key, value);
    },
  };
}
