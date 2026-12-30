// The one seam to Spotify. Nothing else in Nibify may touch `Spicetify.*` (spec #1, "One Spotify seam").
// Tests use the in-memory fake in ./fake.ts. Widened in #4 for the queue, likes, devices and playlists, and in #9 for albums.

export type Repeat = 'off' | 'context' | 'track';

export interface Artist {
  name: string;
  uri: string;
  /** their picture, small, where Spotify gives it along (an open album's artists, a playlist's owner) */
  imageUrl?: string | null;
}

export interface Track {
  uri: string;
  name: string;
  artists: Artist[];
  album: { name: string; uri: string };
  durationMs: number;
  coverUrl: string | null;
  /** Spotify says this is a music video ("Switch to video") */
  isVideo?: boolean;
  /** the song that video is of, whose record this then has (filmed.ts) */
  songUri?: string;
  /** what Spotify tells of this song's music video (its id or uri), when it has one */
  videoLink?: string;
  /** Spotify says it has a Canvas (not said: not known) */
  hasCanvas?: true;
  /** … and where it lies */
  canvasUrl?: string;
}

export interface NowPlaying {
  track: Track | null;
  contextUri: string | null;
  positionMs: number;
  paused: boolean;
  shuffle: boolean;
  /** … and it's Smart Shuffle (Spotify's own songs in between) */
  smart?: true;
  /** shuffled by nibify itself, Spotify's shuffle being off or not */
  mixed?: true;
  repeat: Repeat;
  /** what Spotify doesn't allow while this plays (its own radio, the DJ); left out: all of it's allowed */
  cant?: { shuffle?: true; repeatAll?: true; repeatOne?: true };
  /** 0..1 */
  volume: number;
  muted: boolean;
  /** the song is in Liked Songs (♥) */
  liked: boolean;
}

/** One place in the queue. `uid` tells two copies of the same song apart (Spotify's own queue uid). */
export interface QueueEntry {
  uid: string;
  track: Track;
}

export interface Queue {
  /** Next in queue: the songs the listener queued, in order. These can be moved and removed. */
  queued: QueueEntry[];
  /** Next from: what the album or playlist plays after them. */
  nextFrom: QueueEntry[];
}

/** A Spotify Connect device. */
export interface Device {
  id: string;
  name: string;
  /** Spotify's kind: 'computer', 'smartphone', 'speaker', 'tv', … (lower case) */
  type: string;
  active: boolean;
}

/** A playlist songs can be added to. */
export interface PlaylistRef {
  uri: string;
  name: string;
}

/** A song on an album: its place there, disc and number (each disc numbers its songs from 1). */
export interface AlbumSong extends Track {
  disc: number;
  n: number;
  /** in a playlist: when it was added (ms since 1970), where Spotify says */
  addedAt?: number;
  /** in a playlist: which row it is (the same song can be there twice) */
  uid?: string;
  /** on an album: how often it's been played, by everyone, where Spotify says */
  streams?: number;
  explicit?: boolean;
}

/** One row of a playlist. */
export interface Row {
  uri: string;
  uid?: string;
}
/** Songs of a playlist that stood together, and the one they came after (null: they were first). */
export interface PutBack {
  songs: Row[];
  after: Row | null;
}

/** An album and its songs (#9's drop-down). */
export interface Album {
  uri: string;
  name: string;
  artists: Artist[];
  coverUrl: string | null;
  songs: AlbumSong[];
  /** an album: when it came out, as much of it as is known (2021, 2021-03 or 2021-03-04), and who put it out */
  date?: string;
  label?: string;
  /** a playlist whose songs the listener may take out */
  editable?: boolean;
  /** a playlist of the listener's own: its name and picture are theirs to change */
  own?: boolean;
}

/** What Spotify says about an artist (the sidebar's About the artist). `bio` may hold Spotify's links (HTML). */
export interface ArtistInfo {
  uri: string;
  name: string;
  imageUrl: string | null;
  monthlyListeners: number | null;
  bio: string;
  /** what Spotify's own About pop-up shows besides: followers, place in the world's most listened, their photos */
  followers?: number | null;
  worldRank?: number | null;
  gallery?: string[];
  /** the wide picture over their page, when they've put one there */
  bannerUrl?: string | null;
  popular?: PopularSong[];
  /** the albums of theirs that are listened to the most now, the most first */
  topAlbums?: string[];
  related?: RelatedArtist[];
}
/** One of those their listeners like too ("Fans also like"). */
export interface RelatedArtist extends Artist {
  imageUrl: string | null;
}
/** One of an artist's most played songs; `plays`: in all of Spotify, where it says. */
export interface PopularSong {
  uri: string;
  name: string;
  artists: Artist[];
  albumUri: string;
  coverUrl: string | null;
  durationMs: number;
  plays: number | null;
}

/** Everything an artist has put out, newest first. */
export interface Discography {
  uri: string;
  name: string;
  imageUrl: string | null;
  releases: Release[];
  /** what the artist's own page shows besides, where Spotify says (as ArtistInfo has it) */
  monthlyListeners?: number | null;
  bannerUrl?: string | null;
  popular?: PopularSong[];
  topAlbums?: string[];
  related?: RelatedArtist[];
}
export interface Release {
  uri: string;
  name: string;
  coverUrl: string | null;
  kind: 'album' | 'ep' | 'single' | 'compilation';
  /** as far as Spotify says: 2021-05-07, or 2021 */
  date: string;
  songs: number;
}

/** One of the listener's albums or playlists, to choose from (full screen's parts/RecordPicker). */
export interface ShelfRecord {
  uri: string;
  name: string;
  /** its artists, or whose playlist it is */
  by: string;
  imageUrl: string | null;
}

/** The listener's library as Spotify's left panel has it (#20): folders, which hold playlists and folders, and
 *  playlists, in Spotify's order. Only folders and playlists: no albums, artists, podcasts or books. */
export type LibraryNode =
  | { kind: 'folder'; uri: string; name: string; pinned: boolean; items: LibraryNode[] }
  | { kind: 'playlist'; uri: string; name: string; pinned: boolean; imageUrl: string | null; owner: string };
export type LibraryPlaylist = Extract<LibraryNode, { kind: 'playlist' }>;

/** A song's lyrics, as Spotify's own Lyrics view has them (#10). Line-synced when Spotify knows when each line comes. */
export interface Lyrics {
  synced: boolean;
  /** who provides them ("Musixmatch"), or '' */
  provider: string;
  /** each line and when it starts (ms into the song; 0 on every line when not synced) */
  lines: { ms: number; text: string }[];
}

export type Unsubscribe = () => void;

export type SkipKind = 'next' | 'previous' | 'seek';

/** A play about to start: what it plays (an album, a playlist, an artist…) and the song it starts at, if it says. */
export interface PlayRequest {
  contextUri: string | null;
  songUri: string | null;
}

export interface SpotifyAdapter {
  // now playing
  nowPlaying(): NowPlaying;
  onSongChange(cb: (now: NowPlaying) => void): Unsubscribe;
  onPlayPause(cb: (now: NowPlaying) => void): Unsubscribe;
  // controls
  togglePlay(): void;
  next(): void;
  previous(): void;
  seek(ms: number): void;
  /** Done once Spotify has it on (or off): what's played after it is then shuffled from its first song. */
  setShuffle(on: boolean): Promise<void>;
  /** Shuffle as Spotify's own button goes round: on, Smart Shuffle where what plays has it, off. */
  cycleShuffle(): Promise<void>;
  /** Smart Shuffle for what plays; where it has none, just shuffled. Whether it's on. */
  smartShuffle(): Promise<boolean>;
  /** Resolves once Spotify has it so; rejects when it won't. */
  setRepeat(mode: Repeat): Promise<void>;
  setVolume(volume: number): void;
  toggleMute(): void;
  /** ♥, ✓: puts a song in Liked Songs or an album in the library, or takes it out. */
  setLiked(uri: string, on: boolean): Promise<void>;
  /** Which of these songs and albums are in the library, in their order. Rejects when Spotify can't be asked. */
  inLibrary(uris: readonly string[]): Promise<boolean[]>;
  /** `cb` hears that something was put in the library or taken out, here or in Spotify. */
  onLibraryChange(cb: () => void): Unsubscribe;
  /** The songs put in Liked Songs last, newest first: `most` of them at most. */
  newestLiked(most: number): Promise<string[]>;
  // the queue
  queue(): Queue;
  onQueueChange(cb: (queue: Queue) => void): Unsubscribe;
  addToQueue(uris: string[]): Promise<void>;
  /** One, or several at once. */
  removeFromQueue(uid: string | string[]): Promise<void>;
  /** Moves a queued song to place `to` in Next in queue, or several, kept in the order they're queued in. */
  moveInQueue(uid: string | string[], to: number): Promise<void>;
  /** Plays a song from the queue (or from Next from) now; the songs before it are skipped. */
  jumpTo(uid: string): Promise<void>;
  // elsewhere in Spotify
  devices(): Promise<Device[]>;
  /** the sound comes out of this computer, not another of the listener's devices (yes, when Spotify doesn't say) */
  playsHere(): boolean;
  /** Whether the music plays on this computer, not on another device (a phone, a speaker): a lock holds only here. */
  playingHere(): boolean;
  /** The device the music plays on when it isn't this computer (Spotify's "Playing on …"), else null. */
  playingOn(): Device | null;
  transferTo(deviceId: string): Promise<void>;
  /** The listener's playlists that songs can be added to. */
  playlists(): Promise<PlaylistRef[]>;
  /** Makes a playlist of the listener's, first in the library, with nothing in it. Rejects when it didn't come about. */
  makePlaylist(name: string): Promise<PlaylistRef>;
  /** Puts songs at the end of a playlist. Comes to how many it had before, for `takeBack`; null when that can't be told. */
  addToPlaylist(playlistUri: string, uris: string[]): Promise<number | null>;
  /** Takes songs just added out again: only those past the first `from`. Rejects, with nothing taken out, when they
   *  aren't there. */
  takeBack(playlistUri: string, uris: string[], from: number): Promise<void>;
  /** Takes these rows of a playlist out of it, no other copies of the same songs. Rejects, with nothing taken out, when
   *  it can't tell which rows they are. */
  removeFromPlaylist(playlistUri: string, songs: readonly Row[]): Promise<void>;
  /** …and in again where they were; at the end when the song they came after is gone. */
  putBack(playlistUri: string, places: readonly PutBack[]): Promise<void>;
  /** Moves rows of a playlist, in this order, to after another one (null: to its top). */
  moveInPlaylist(playlistUri: string, songs: readonly Row[], after: Row | null): Promise<void>;
  /** All the listener's albums and playlists, the latest used first. */
  shelf(): Promise<{ albums: ShelfRecord[]; playlists: ShelfRecord[] }>;
  /** The moods of these songs, albums and playlists, the strongest first, as the 2D view tells them. Only what it can: none
   *  before its Moods have been read once, or while it hasn't been opened. */
  moods(of: readonly { uri: string; name: string }[]): Promise<Record<string, string[] | null>>;
  /** The library's folders and playlists, as a tree (#20). */
  libraryTree(): Promise<LibraryNode[]>;
  /** Opens Spotify's own right-click menu for a library playlist or folder where the pointer is (#15). False when Spotify
   *  has none to give (a folder its own list hasn't drawn). */
  libraryMenu(item: { uri: string; kind: 'playlist' | 'folder'; name: string }, at: { x: number; y: number }): boolean;
  /** `cb` hears which playlist (its uri) has changed: songs added, taken out or moved, by nibify, the 2D view or Spotify's
   *  own pages and menus on this computer. */
  onPlaylistChange(cb: (uri: string) => void): Unsubscribe;
  /** Fills a drag of nibify's (a song, an album, a playlist, a folder) as Spotify fills its own, so Spotify's queue, pages
   *  and folders take it, and the 2D view's playlists. Several songs at once: all of their addresses, in order. */
  dragLibraryItem(e: DragEvent, uri: string | readonly string[], name: string): void;
  /** Moves a playlist or folder into a folder of the library, at its top (#20). Rejects when Spotify refuses. */
  moveToFolder(uri: string, folderUri: string): Promise<void>;
  /** Takes down where these playlists or folders are in the library, before they're moved. What it comes to puts them
   *  back there; that rejects when one couldn't be. */
  rememberPlaces(uris: string[]): Promise<() => Promise<void>>;
  /** The song's lyrics; null when Spotify has none for it. Rejects when Spotify can't be asked. */
  lyrics(track: Track): Promise<Lyrics | null>;
  /** A song's tempo, beats a minute, as Spotify has measured it; null: it has none (an episode, a file of yours). */
  tempo(uri: string): Promise<number | null>;
  /** Spotify's own full-screen buttons (the bottom bar's, the Now Playing panel's Expand) are caught and call `cb`
   *  instead, so they open Nibify's full-screen player (#10). */
  onFullScreenButton(cb: () => void): Unsubscribe;
  /** About an artist; null when Spotify says nothing. */
  artist(uri: string): Promise<ArtistInfo | null>;
  /** Everything an artist has put out. Rejects when Spotify can't be asked. */
  discography(uri: string): Promise<Discography>;
  // albums (#9)
  album(uri: string): Promise<Album>;
  /** A playlist's songs, in the same shape (one disc, numbered in order; each song keeps its own album and cover). */
  playlist(uri: string): Promise<Album>;
  /** Which album a song is on; null when Spotify won't say. */
  albumOfSong(uri: string): Promise<string | null>;
  /** Songs that go with a playlist, as Spotify recommends them under one of your own: none that's in it or in `skip`.
   *  Rejects when Spotify won't say. */
  recommended(uri: string, songs: readonly Track[], skip: readonly string[], most: number): Promise<Track[]>;
  /** Songs that go with this one: Spotify's radio of it, the nearest first. Rejects when Spotify won't say. */
  radio(songUri: string): Promise<Track[]>;
  /** how many times each song of a playlist is played by everyone, by the song's uri: as many as Spotify tells of.
   *  `gone`: the playlist was closed, no more is asked */
  playlistStreams(uri: string, songs: readonly { uri: string; album: { uri: string } }[], gone?: AbortSignal): Promise<Map<string, number>>;
  /** Every play started on this computer (Spotify's own buttons, the 2D view, playAlbum) is asked of `allow` first;
   *  refused, it doesn't play at all. Another device's plays aren't seen. */
  guardPlays(allow: (play: PlayRequest) => boolean): Unsubscribe;
  /** Every skip and seek on this computer (Spotify's own buttons and keys, and next/previous/seek here) is asked of
   *  `allow` first; refused, it doesn't happen. */
  guardSkips(allow: (skip: SkipKind) => boolean): Unsubscribe;
  /** Plays an album or a playlist, from its first song or from `fromSongUri`; when that song is in it more than once,
   *  from its first or from the one with `copy` of it before it. */
  playAlbum(uri: string, fromSongUri?: string, copy?: number): Promise<void>;
  /** Plays an album or a playlist by Spotify's own shuffle, from any song of it. Seen to once it plays: Spotify can turn
   *  its shuffle off again, or keep the songs in their order, as it starts another record. `asSpotify`: only if that's how Spotify has this one; found not to be, it begins at
   *  its first song, in order. */
  playShuffled(uri: string, how?: { asSpotify?: boolean }): Promise<void>;
  /** Plays an artist, what's listened to the most first, or from one of those songs on, as their own page does. */
  playArtist(uri: string, from?: Pick<PopularSong, 'uri' | 'albumUri'>): Promise<void>;
  // navigation inside Spotify
  location(): string;
  navigate(path: string): void;
  /** Asks `allow` about each page Spotify is about to open by itself (a card, a menu's "Go to album"); refused, it doesn't.
   *  Pages nibify opens (`navigate`) aren't asked about. */
  guardPages(allow: (path: string) => boolean): Unsubscribe;
  /** Asks `allow` before Spotify goes a page back (-1) or forward (1) by itself; refused, it stays. `back` and `backBy` aren't
   *  asked about. */
  guardSteps(allow: (way: -1 | 1) => boolean): Unsubscribe;
  /** Spotify's own Back. */
  back(): void;
  /** Back `steps` pages at once, in one move (the pages between aren't shown). */
  backBy(steps: number): void;
  /** Like navigate, but replaces the current history entry (no back step). */
  replace(path: string): void;
  /** `back`: whether it was reached by going back (or forward), not by a link or the Home button; undefined when Spotify
   *  doesn't say. A page that sent you on at once (Home, to the view it stands for) isn't said, and what it sent you on to
   *  was reached as it was. */
  onNavigate(cb: (path: string, back?: boolean) => void): Unsubscribe;
  // the right panel, where the Nibify sidebar lives
  /** Opens Spotify's Now Playing panel (the right panel). */
  showNowPlayingPanel(): void;
  // Spotify's own storage on this computer (Spicetify.LocalStorage), where the 2D view keeps its settings
  stored(key: string): string | null;
  store(key: string, value: string): void;
  // for reports the owner pastes back (lib/pagereport.ts)
  /** What Spotify says about where it plays and whether plays are guarded, for the lock's report (no names). */
  playReport(): Record<string, unknown>;
  /** What Spotify says about its right panel (which one is open, the ways to open one), for the Friend Activity report. */
  panelReport(): Record<string, unknown>;
  /** What nibify asks of Spotify that this Spotify hasn't got, and what goes without it; and how the queue reads. */
  needsReport(): { missing: string[]; queue: string };
  /** How the last song pressed in a record started, and how long Spotify took to give the last playlist, and where its songs' play counts came from; and how songs to go with it were found (no names). */
  playedReport(): { pressed: string; read: string; streams: string; recommended: string };
  /** Spotify's version, or '?'. */
  version(): string;
  /** Puts `text` on the clipboard; resolves once it's there, rejects if it can't. */
  copy(text: string): Promise<void>;
}
