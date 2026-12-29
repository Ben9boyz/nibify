// Nibify's settings, kept on this computer in localStorage under one key, nibify:settings: what the room follows
// and whether it's held light or dark, the accent (Tune the room, #6), the view last used, 2D or 3D (#5), and where the player
// is: the Nibify sidebar, or Spotify's own bottom bar with nibify's record in it and Spotify's panel, modified or not; how an album opens in 2D, how many
// covers to a row there and where their names go; the record pressing (#11), for every record that plays; and how
// listening starts, Intentional or Free (#7).
import type { View } from '../home';

export type CoverStrength = 'full' | 'faint';
/** the room's colour: the playing album's, nibify's own (lit by the clock), Spotify's, or one you pick */
export type Background = 'album' | 'nibify' | 'spotify' | 'custom';
/** the accent: the playing album's, Spotify's green, or one you pick */
export type Accent = 'album' | 'spotify' | 'custom';
export type RoomScheme = 'auto' | 'light' | 'dark';
/** the look as one choice: everything from the album, Spotify's own, or each part set by hand ('custom') */
export type Look = 'album' | 'spotify' | 'custom';
const HEX = /^#[0-9a-f]{6}$/i;
const hexOr = (v: unknown, fallback: string): string => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);
/** the player (#13): nibify's sidebar; Spotify's own Now Playing panel made nibify's ('modified'); or Spotify's own,
 *  as it is ('original'). Both Spotify ones use Spotify's bottom bar, with nibify's record in it. */
export type PlayerPlace = 'nibify' | 'modified' | 'original';
export const PLAYER_PLACES: readonly PlayerPlace[] = ['nibify', 'modified', 'original'];
/** the stored Player, the two it had before (#14) carried over: the sidebar is nibify, the bar original Spotify */
const playerOf = (v: unknown): PlayerPlace => (v === 'bar' ? 'original' : (PLAYER_PLACES.find((p) => p === v) ?? 'nibify'));
/** how an album opens in the 2D view: a drop-down under its row, or pulled out, turned over, filling the view */
/** the drop-down under the row; turned over into Spotify's own page ('pull'); or turned over into nibify's own sleeve */
export type AlbumOpens = 'drop' | 'pull' | 'sleeve';
/** where a 2D cover's name and artist go: under it, or over it on hover */
export type Labels = 'under' | 'hover';
/** the record's pressing (nibify-old's Vinyl `press`): coloured by the playing record, except black */
export type Press = 'glass' | 'clear' | 'solid' | 'marble' | 'black' | 'translucent' | 'splatter' | 'halo' | 'swirl' | 'glow' | 'ink';
/** a halo round the record in its own colours (the owner's ask) */
export type RecordGlow = 'off' | 'soft' | 'strong';
export const PRESSES: readonly Press[] = ['glass', 'clear', 'solid', 'marble', 'black', 'translucent', 'splatter', 'halo', 'swirl', 'glow', 'ink'];
const pressesOf = (saved: unknown): Press[] => {
  const some = Array.isArray(saved) ? PRESSES.filter((p) => saved.includes(p)) : [];
  return some.length ? some : [...PRESSES];
};
/** what the record's label shows: the name printed round it, or the cover's artwork */
export type LabelStyle = 'ring' | 'art';
/** the turntable's tonearm */
export type Arm = 'brass' | 'silver' | 'black';
/** the turntable's body under the platter: none (the record and arm alone, as it first was), or a plinth */
export type Deck = 'none' | 'wood' | 'black' | 'white';
/** how listening goes (#7): Intentional, where an album can be locked, or Free, where nothing is ever held */
export type ListenMode = 'intentional' | 'free';
/** whether the deck follows the mouse or stays static */
export type TiltMode = 'mouse' | 'static';
/** in Intentional, when the lock is asked: a pop-up as you press play, before it plays (nibify-old's start question),
 *  or in the sidebar once the record has started */
export type LockAsk = 'popup' | 'after';
/** covers to a row in the 2D view: 0 is as many as fit (compact's own), else 3–10 */
export const PER_ROW = { min: 3, max: 20 };
export interface Settings {
  look: Look;
  background: Background;
  /** the colour picked for the background ('custom') */
  backgroundColour: string;
  accent: Accent;
  /** the colour picked for the accent ('custom') */
  accentColour: string;
  scheme: RoomScheme;
  view: View;
  player: PlayerPlace;
  albumOpens: AlbumOpens;
  /** playlists to a row in the 2D view (0: as many as fit) */
  perRow: number;
  /** albums to a row (every other grid of covers there) */
  perRowAlbums: number;
  /** the two are kept the same */
  rowsLinked: boolean;
  labels: Labels;
  /** one pressing for every record, or `random`: each album its own (lib/pressing.ts `pressOf`) */
  press: Press | 'random';
  /** the pressing was picked here, not the one nibify came with (it was stained glass, and is now shuffled) */
  pressPicked: boolean;
  /** the pressings `random` picks from, never none */
  randomFrom: Press[];
  /** the albums given a pressing of their own instead (lib/shuffled.ts), by their cover's name */
  pressFor: Record<string, Press>;
  labelStyle: LabelStyle;
  recordGlow: RecordGlow;
  /** on the turntable, a single is a 45 in its own small sleeve; off, every record is an LP (as #1 has it) */
  singles45: boolean;
  arm: Arm;
  deck: Deck;
  /** the mode Spotify opens in */
  startMode: ListenMode;
  lockAsk: LockAsk;
  /** the playing cover, blurred, behind the room (as in full screen) */
  coverGlow: boolean;
  /** how much of it shows: all of it, the background itself, or faint, a glow over the room (as it first was) */
  coverStrength: CoverStrength;
  /** locking an album opens the full-screen player (#7) */
  lockFullScreen: boolean;
  /** playlists can be locked too, not only albums (#7) */
  lockPlaylists: boolean;
  /** Lite mode (#16), for slow computers: no blur outside full screen, and albums open straight to Spotify's page */
  lite: boolean;
  /** with an album opening as Spotify's page: that page fills the view, as a plain Spotify page, not floating over
   *  the 2D view (#24) */
  fillView: boolean;
  /** Spotify's library on the left, iTunes-style (#15) */
  library: boolean;
  /** the library's Liked Songs row (#15) */
  likedSongs: boolean;
  /** the library's folders, as Spotify has them; off, one flat list by name (#20) */
  folders: boolean;
  /** opening Albums or Artists from the library's head collapses Spotify's library; off, it stays open (the owner's ask) */
  autoCollapse: boolean;
  /** the library hides at the window's left edge and slides out when the pointer comes near it (the owner's ask) */
  libraryDynamic: boolean;
  /** the deck's tilt mode: follow the mouse, or stay static */
  tiltMode: TiltMode;
  /** the sleeve sits in front of the turntable by default */
  sleeveFront: boolean;
  /** modified Spotify: a song's Canvas video plays at the top of Spotify's Now Playing panel in place of the
   *  turntable; off, the turntable is always there (#19, the owner's ask) */
  canvasVideo: boolean;
  /** modified Spotify: the top of the Now Playing panel is the turntable with its arm; off, just the album and its
   *  record turning beside it, as in the bottom bar (the owner's ask) */
  panelTurntable: boolean;
}

const KEY = 'nibify:settings';

const perRowOf = (n: unknown): number => {
  const v = Math.round(Number(n));
  return !Number.isFinite(v) || v <= 0 ? 0 : Math.max(PER_ROW.min, Math.min(PER_ROW.max, v));
};

/** what each of the two ready-made looks sets */
export const LOOKS = {
  album: { background: 'album', accent: 'album', scheme: 'auto', coverGlow: true, coverStrength: 'full' },
  spotify: { background: 'spotify', accent: 'spotify', scheme: 'dark', coverGlow: false, coverStrength: 'full' },
} as const;

export function loadSettings(): Settings {
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // (a broken setting: the defaults)
  }
  // (before, the room followed the record or the clock: the clock's room is nibify's own)
  const old = (saved as { room?: string }).room;
  const background: Background = (['album', 'nibify', 'spotify', 'custom'] as const).find((b) => b === saved.background) ?? (old === 'clock' ? 'nibify' : 'album');
  const accent = (['album', 'spotify', 'custom'] as const).find((a) => a === saved.accent) ?? 'album';
  const scheme = saved.scheme === 'light' || saved.scheme === 'dark' ? saved.scheme : 'auto';
  const coverGlow = saved.coverGlow !== false;
  const coverStrength = saved.coverStrength === 'faint' ? 'faint' : 'full';
  const now = { background, accent, scheme, coverGlow, coverStrength } as const;
  // (saved before there was one choice: whichever look the parts make, else custom)
  const look: Look =
    (['album', 'spotify', 'custom'] as const).find((l) => l === saved.look) ?? (Object.keys(LOOKS) as ('album' | 'spotify')[]).find((l) => Object.entries(LOOKS[l]).every(([k, v]) => now[k as keyof typeof now] === v)) ?? 'custom';
  return {
    look,
    background,
    backgroundColour: hexOr(saved.backgroundColour, '#2a3550'),
    accent,
    accentColour: hexOr(saved.accentColour, '#d6a84e'),
    scheme,
    view: saved.view === '3d' ? '3d' : '2d',
    player: playerOf(saved.player),
    albumOpens: saved.albumOpens === 'pull' || saved.albumOpens === 'sleeve' ? saved.albumOpens : 'drop',
    perRow: perRowOf(saved.perRow),
    // (before, one count did for both)
    perRowAlbums: perRowOf(saved.perRowAlbums ?? saved.perRow),
    rowsLinked: saved.rowsLinked === true,
    labels: saved.labels === 'hover' ? 'hover' : 'under',
    // (shuffled until one is picked. Stained glass saved before it was noted who picked it was most likely just the
    // one it came with)
    press: PRESSES.includes(saved.press as Press) && (saved.press !== 'glass' || saved.pressPicked === true) ? (saved.press as Press) : 'random',
    pressPicked: saved.pressPicked === true,
    randomFrom: pressesOf(saved.randomFrom),
    pressFor: Object.fromEntries(Object.entries(saved.pressFor ?? {}).filter(([, p]) => PRESSES.includes(p))),
    labelStyle: saved.labelStyle === 'art' ? 'art' : 'ring',
    recordGlow: saved.recordGlow === 'soft' || saved.recordGlow === 'strong' ? saved.recordGlow : 'off',
    singles45: saved.singles45 === true,
    arm: saved.arm === 'silver' || saved.arm === 'black' ? saved.arm : 'brass',
    deck: saved.deck === 'wood' || saved.deck === 'black' || saved.deck === 'white' ? saved.deck : 'none',
    startMode: saved.startMode === 'intentional' ? 'intentional' : 'free',
    lockAsk: saved.lockAsk === 'after' ? 'after' : 'popup',
    coverGlow,
    coverStrength,
    lockFullScreen: saved.lockFullScreen !== false,
    lockPlaylists: saved.lockPlaylists === true,
    lite: saved.lite === true,
    fillView: saved.fillView === true,
    library: saved.library === true,
    likedSongs: saved.likedSongs !== false,
    folders: saved.folders !== false,
    autoCollapse: saved.autoCollapse === true,
    libraryDynamic: saved.libraryDynamic === true,
    tiltMode: saved.tiltMode === 'static' ? 'static' : 'mouse',
    sleeveFront: saved.sleeveFront !== false,
    canvasVideo: saved.canvasVideo !== false,
    panelTurntable: saved.panelTurntable !== false,
  };
}

export const settings = $state<Settings>(loadSettings());

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...settings }));
  } catch {
    // (no storage: it just won't be remembered)
  }
}

/** Album or Spotify set every part of the look; Custom keeps the parts as they are, to be set one by one. */
export function setLook(look: Look): void {
  settings.look = look;
  if (look !== 'custom') Object.assign(settings, LOOKS[look]);
  save();
}

export function setBackground(background: Background, colour?: string): void {
  settings.background = background;
  if (colour) settings.backgroundColour = hexOr(colour, settings.backgroundColour);
  save();
}
export function setAccent(accent: Accent, colour?: string): void {
  settings.accent = accent;
  if (colour) settings.accentColour = hexOr(colour, settings.accentColour);
  save();
}
export function setRoomScheme(scheme: RoomScheme): void {
  settings.scheme = scheme;
  save();
}
export function setView(view: View): void {
  if (settings.view === view) return;
  settings.view = view;
  save();
}
export function setPlayer(player: PlayerPlace): void {
  settings.player = player;
  save();
}
export function setFillView(fillView: boolean): void {
  settings.fillView = fillView;
  save();
}
export function setAlbumOpens(albumOpens: AlbumOpens): void {
  settings.albumOpens = albumOpens;
  save();
}
/** So many to a row, of playlists or of albums; of both while they are kept the same. */
export function setPerRow(perRow: number, of: 'playlists' | 'albums' = 'playlists'): void {
  const n = perRowOf(perRow);
  if (of === 'playlists' || settings.rowsLinked) settings.perRow = n;
  if (of === 'albums' || settings.rowsLinked) settings.perRowAlbums = n;
  save();
}
/** Keeps playlists and albums the same, or lets each have its own. Joined, the albums take the playlists' count. */
export function setRowsLinked(rowsLinked: boolean): void {
  settings.rowsLinked = rowsLinked;
  if (rowsLinked) settings.perRowAlbums = settings.perRow;
  save();
}
export function setLabels(labels: Labels): void {
  settings.labels = labels;
  save();
}
export function setPress(press: Press | 'random'): void {
  settings.press = press;
  settings.pressPicked = true;
  save();
}
/** plenty of albums to remember; the one given its pressing longest ago goes first */
const PRESSED = 500;
/** One album's own pressing, or null for the one it draws. */
export function setPressFor(album: string, press: Press | null): void {
  const { [album]: _, ...others } = settings.pressFor;
  settings.pressFor = press ? Object.fromEntries([...Object.entries(others).slice(1 - PRESSED), [album, press]]) : others;
  save();
}
/** Ticks or unticks a pressing for `random`; the last one ticked stays. */
export function flipRandom(press: Press): void {
  const on = settings.randomFrom.includes(press);
  if (on && settings.randomFrom.length === 1) return;
  settings.randomFrom = PRESSES.filter((p) => (p === press ? !on : settings.randomFrom.includes(p)));
  save();
}
export function setRandomFrom(presses: readonly Press[]): void {
  settings.randomFrom = pressesOf(presses);
  save();
}
export function setLabelStyle(labelStyle: LabelStyle): void {
  settings.labelStyle = labelStyle;
  save();
}
export function setRecordGlow(recordGlow: RecordGlow): void {
  settings.recordGlow = recordGlow;
  save();
}
export function setArm(arm: Arm): void {
  settings.arm = arm;
  save();
}
export function setDeck(deck: Deck): void {
  settings.deck = deck;
  save();
}
export function setStartMode(startMode: ListenMode): void {
  settings.startMode = startMode;
  save();
}
export function setLockAsk(lockAsk: LockAsk): void {
  settings.lockAsk = lockAsk;
  save();
}
export function setCoverGlow(coverGlow: boolean, coverStrength: CoverStrength = settings.coverStrength): void {
  settings.coverGlow = coverGlow;
  settings.coverStrength = coverStrength;
  save();
}
export function setLockFullScreen(lockFullScreen: boolean): void {
  settings.lockFullScreen = lockFullScreen;
  save();
}
export function setLockPlaylists(lockPlaylists: boolean): void {
  settings.lockPlaylists = lockPlaylists;
  save();
}
export function setLite(lite: boolean): void {
  settings.lite = lite;
  save();
}
/** how an album opens now: as "An album opens" says, or Spotify's page straight away in Lite mode (#16), which leaves
 *  the setting as it is for when Lite mode is off */
/** whether the playing cover, blurred, is behind the room now: as Tune the room says, never in Lite mode (#16),
 *  which leaves the setting as it is */
export const coverGlowNow = (): boolean => settings.coverGlow && !settings.lite;
/** Pages opened from the 2D view fill it, as Spotify's plain page: "An album opens" is Spotify's page with Fill the
 *  view (#24), or Lite mode is on */
export const fillsView = (): boolean => settings.lite || (settings.albumOpens === 'pull' && settings.fillView);
/** whether Spotify's own pages float over the 2D view: only when an album opens in Spotify's sleeve (else they fill the
 *  main view, as Spotify has them, and fade in: lib/arrive.ts) */
export const pagesFloat = (): boolean => settings.albumOpens === 'pull' && !fillsView();
export const albumOpensNow = (): AlbumOpens | 'page' => (fillsView() ? 'page' : settings.albumOpens);
export function setLibrary(library: boolean): void {
  settings.library = library;
  save();
}
export function setLikedSongs(likedSongs: boolean): void {
  settings.likedSongs = likedSongs;
  save();
}
export function setFolders(folders: boolean): void {
  settings.folders = folders;
  save();
}
export function setLibraryDynamic(libraryDynamic: boolean): void {
  settings.libraryDynamic = libraryDynamic;
  save();
}
export function setAutoCollapse(autoCollapse: boolean): void {
  settings.autoCollapse = autoCollapse;
  save();
}
export function setTiltMode(tiltMode: TiltMode): void {
  settings.tiltMode = tiltMode;
  save();
}
export function setSleeveFront(sleeveFront: boolean): void {
  settings.sleeveFront = sleeveFront;
  save();
}
export function setSingles45(singles45: boolean): void {
  settings.singles45 = singles45;
  save();
}
export function setPanelTurntable(panelTurntable: boolean): void {
  settings.panelTurntable = panelTurntable;
  save();
}
export function setCanvasVideo(canvasVideo: boolean): void {
  settings.canvasVideo = canvasVideo;
  save();
}
