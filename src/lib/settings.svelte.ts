// Nibify's settings, kept on this computer in localStorage under one key, nibify:settings: what the room follows
// and whether it's held light or dark, the accent (Settings, #6), the view last used, 2D or 3D (#5), and where the player
// is: the Nibify sidebar, or Spotify's own bottom bar with nibify's record in it and Spotify's panel, modified or not; how an album opens in 2D, how many
// covers to a row there and where their names go; the record pressing (#11), for every record that plays; and how
// listening starts, Intentional or Free (#7).

import { cleanDesign, cleanOwn, madeAs, newId, type Design, type OwnParts, type OwnTheme } from './design';
import { BLURS, type Blur } from './grade';
import { THEME_NAMES, themeOf, type Theme } from './themes';
export type CoverStrength = 'full' | 'faint';
/** the room's colour: the playing album's, nibify's own (lit by the clock), Spotify's, or one you pick */
export type Background = 'album' | 'nibify' | 'spotify' | 'custom';
/** the accent: the playing album's, Spotify's green, or one you pick */
export type Accent = 'album' | 'spotify' | 'custom';
export type RoomScheme = 'auto' | 'light' | 'dark';
/** the look as one choice: everything from the album, that through panes of glass, Spotify's own, or each part set by hand ('custom') */
export type Look = 'album' | 'glass' | 'spotify' | Theme | 'custom';
const HEX = /^#[0-9a-f]{6}$/i;
const hexOr = (v: unknown, fallback: string): string => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);
/** the player (#13): nibify's sidebar; Spotify's own Now Playing panel made nibify's ('modified'); or Spotify's own,
 *  as it is ('original'). Both Spotify ones use Spotify's bottom bar, with nibify's record in it. */
export type PlayerPlace = 'nibify' | 'modified' | 'original';
export type HomePage = 'nibify' | 'spotify';
/** how an album opens in the 2D view: a drop-down under its row, or pulled out, turned over, filling the view */
/** the drop-down under the row; turned over into Spotify's own page ('pull'); or turned over into nibify's own sleeve */
export type AlbumOpens = 'drop' | 'pull' | 'sleeve';
export const ALBUM_OPENS: readonly (readonly [AlbumOpens, string])[] = [['drop', 'Drop-down'], ['pull', 'Spotify’s page'], ['sleeve', 'Nibify’s sleeve']];
export const ALBUM_OPENS_SAID: Record<AlbumOpens, string> = {
  drop: 'Its songs open under its row.',
  pull: 'Spotify’s own page fills the view.',
  sleeve: 'Its cover and songs fill the view.',
};
/** where a 2D cover's name and artist go: under it, or over it on hover */
export type Labels = 'under' | 'hover';
/** the record's pressing (nibify-old's Vinyl `press`): coloured by the playing record, except black */
export type Press = 'glass' | 'clear' | 'solid' | 'marble' | 'black' | 'translucent' | 'splatter' | 'halo' | 'swirl' | 'glow' | 'ink' | 'picture' | 'galaxy' | 'burst' | 'split' | 'smoke' | 'agate';
/** a halo round the record in its own colours (the owner's ask) */
export type RecordGlow = 'off' | 'soft' | 'strong';
export const PRESSES: readonly Press[] = ['glass', 'clear', 'solid', 'marble', 'black', 'translucent', 'splatter', 'halo', 'swirl', 'glow', 'ink', 'picture', 'galaxy', 'burst', 'split', 'smoke', 'agate'];
/** how many there were before it was noted (`pressesKnown`) */
const PRESSES_ONCE = 11;
const pressesOf = (saved: unknown, known = PRESSES_ONCE): Press[] => {
  // (all there were, ticked: the ones that have come since are too)
  if (Array.isArray(saved) && known < PRESSES.length && PRESSES.slice(0, known).every((p) => saved.includes(p))) return [...PRESSES];
  const some = Array.isArray(saved) ? PRESSES.filter((p) => saved.includes(p)) : [];
  return some.length ? some : [...PRESSES];
};
/** what the record's label shows: the name printed round it, or the cover's artwork */
export type LabelStyle = 'ring' | 'art';
/** the turntable's tonearm */
export type Arm = 'brass' | 'silver' | 'black' | 'white' | 'copper';
export const ARMS: readonly Arm[] = ['brass', 'silver', 'black', 'white', 'copper'];
/** its tube: a slow S, or straight */
export type ArmShape = 'curved' | 'straight';
/** the turntable's body under the platter: none (the record and arm alone, as it first was), or a plinth */
export type Deck = 'none' | 'wood' | 'oak' | 'rosewood' | 'black' | 'white' | 'steel' | 'acrylic' | 'album';
export const DECKS: readonly Deck[] = ['none', 'wood', 'oak', 'rosewood', 'black', 'white', 'steel', 'acrylic', 'album'];
/** how listening goes (#7): Intentional, where an album can be locked, or Free, where nothing is ever held */
export type ListenMode = 'intentional' | 'free';
/** whether the deck follows the mouse or stays static */
export type TiltMode = 'mouse' | 'static';
/** in Intentional, when the lock is asked: a pop-up as you press play, before it plays (nibify-old's start question),
 *  or in the sidebar once the record has started */
export type LockAsk = 'popup' | 'after';
/** covers to a row in the 2D view: 0 is as many as fit (compact's own), else 3–10 */
export const PER_ROW = { min: 3, max: 20 };
/** what a song tells in an open record, besides its name: each can be left out (Settings → 2D → Columns) */
export const ALBUM_COLUMNS = [['bar', 'Popularity bar'], ['streams', 'Spotify plays'], ['plays', 'Your plays'], ['length', 'Length']] as const;
export const LIST_COLUMNS = [['album', 'Album'], ['added', 'Date added'], ...ALBUM_COLUMNS] as const;
export type SongColumn = (typeof LIST_COLUMNS)[number][0];
/** (saved is what's left out, so a column that comes later is there) */
const columnsOff = (saved: unknown, asked = true): SongColumn[] => LIST_COLUMNS.map(([c]) => c).filter((c) => (!asked && c === 'plays') || (Array.isArray(saved) && saved.includes(c)));

export type VinylSound = 'off' | 'soft' | 'worn';
/** a song's Canvas in nibify's full screen: in the middle under the song's name and the buttons ('room'), large behind those and the words ('behind'), in the words' own column, behind them ('under'), to the left of all of it,
 *  on a tall sleeve with the record in it ('cover'); or whole, on a card of its own: on the left with the turntable down
 *  over its foot ('over'), or with the turntable under the
 *  name ('stand'), where the words are ('words'), where the turntable is ('deck'); or not (parts/FullCanvas) */
export type FullCanvas = 'room' | 'behind' | 'under' | 'beside' | 'cover' | 'over' | 'stand' | 'words' | 'deck' | 'off';
export const FULL_CANVAS = [
  ['room', 'In the middle'],
  ['behind', 'Behind lyrics and controls'],
  ['under', 'Behind the lyrics'],
  ['beside', 'On the left'],
  ['cover', 'Tall sleeve'],
  ['over', 'Behind the turntable'],
  ['stand', 'Turntable under the name'],
  ['words', 'Instead of lyrics'],
  ['deck', 'Instead of turntable'],
  ['off', 'Off'],
] as const;
export const FULL_CANVAS_HINTS: Record<FullCanvas, string> = {
  room: 'In full screen, a song’s video plays in the middle, the buttons on top of it.',
  behind: 'In full screen, a song’s video fills the right side, behind the lyrics and the controls.',
  under: 'In full screen, a song’s video stands on the right, behind the lyrics or the queue. With neither on, it’s there by itself.',
  beside: 'In full screen, a song’s video plays on the left, the turntable beside it.',
  cover: 'In full screen, a song’s video is the album’s cover, on a tall sleeve with the record in it.',
  over: 'In full screen, a song’s video stands on the left, and the turntable goes down in front of its foot.',
  stand: 'In full screen, a song’s video stands on the left, and the turntable goes down under the name.',
  words: 'In full screen, a song’s video stands where the lyrics and the queue are. Their buttons bring them back over it.',
  deck: 'In full screen, a song’s video stands where the turntable is. A song without one has the turntable.',
  off: 'In full screen, the record alone.',
};

/** how that Canvas is drawn, where it stands by itself: its edges gone over into the room, on a card, from the window's top to its
 *  foot, or as a print with a white edge. In the middle, under the name, it's always soft */
export type CanvasLook = 'soft' | 'card' | 'tall' | 'print';
export const CANVAS_LOOKS = [
  ['soft', 'Soft edges'],
  ['card', 'Clean card'],
  ['tall', 'Full height'],
  ['print', 'Print'],
] as const;
export const CANVAS_LOOK_HINTS: Record<CanvasLook, string> = {
  soft: 'It melts into the background on every side.',
  card: 'All of the picture, with round corners.',
  tall: 'From the top of the window to the bottom, soft at the sides.',
  print: 'All of the picture, with a white edge as on a photo.',
};
/** on the sleeve, which has a sharp edge where the record comes out whichever it is */
export const SLEEVE_LOOK_HINTS: Record<CanvasLook, string> = {
  soft: 'Soft on the left, sharp where the record comes out.',
  card: 'A whole sleeve, sharp on every side.',
  tall: 'From the top of the window to the bottom, soft there and on the left, sharp where the record comes out.',
  print: 'A whole sleeve with a white edge.',
};
/** it can be chosen for the Canvas that stands there */
export const hasLook = (on: FullCanvas): boolean => on === 'beside' || on === 'cover' || on === 'over' || on === 'stand' || on === 'words' || on === 'deck';

export interface Settings {
  look: Look;
  /** Custom: what the theme of your own that's on is made of, with the parts below (lib/design.ts) */
  design: Design;
  /** the themes of your own, and which of them Custom is; what's changed is kept in it */
  own: OwnTheme[];
  ownNow: string | null;
  background: Background;
  /** the colour picked for the background ('custom') */
  backgroundColour: string;
  accent: Accent;
  /** the colour picked for the accent ('custom') */
  accentColour: string;
  scheme: RoomScheme;
  /** what Home is: nibify's covers, or Spotify's own page */
  home: HomePage;
  /** with nibify's Home: links to albums, playlists and artists open in nibify wherever they are, not only on its covers */
  nibLinks: boolean;
  player: PlayerPlace;
  albumOpens: AlbumOpens;
  /** how a playlist does */
  listOpens: AlbumOpens;
  /** the two are kept the same */
  opensLinked: boolean;
  /** it's the sleeve, and it stays in place, until something else is asked for: what was kept before that wasn't anyone's
   *  choice (the owner's ask) */
  opensAsked: true;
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
  /** how many pressings there were when that was saved: newer ones are picked from too, if all were */
  pressesKnown: number;
  /** the albums given a pressing of their own instead (lib/shuffled.ts), by their cover's name */
  pressFor: Record<string, Press>;
  labelStyle: LabelStyle;
  recordGlow: RecordGlow;
  fullCanvas: FullCanvas;
  /** it's off until it's asked for: what was kept before that wasn't anyone's choice (the owner's ask) */
  fullCanvasAsked: true;
  /** the buttons over a Canvas in the middle come up at the foot of the video, not where they are without one */
  canvasLow: boolean;
  canvasLook: CanvasLook;
  /** the full-screen turntable in Spotify's own whole screen (lib/whole.ts): off, as that says "press F11 to exit" over it. (It
   *  was on for a day as `fullWhole`, so that isn't read any more) */
  wholeScreen: boolean;
  /** the line round an album's or playlist's cover, for how far you are (twod/cards). Off, it's still remembered (Continue) */
  coverLine: boolean;
  /** (it was on by itself at first: only one switched on since then counts) */
  coverLineAsked: true;
  /** a record's own sound over the music (lib/vinylSound) */
  vinylSound: VinylSound;
  /** on the turntable, a single is a 45 in its own small sleeve; off, every record is an LP (as #1 has it) */
  singles45: boolean;
  arm: Arm;
  armShape: ArmShape;
  deck: Deck;
  /** the mode Spotify opens in */
  startMode: ListenMode;
  lockAsk: LockAsk;
  /** the playing cover, blurred, behind the room (as in full screen) */
  coverGlow: boolean;
  /** how much of it shows: all of it, the background itself, or faint, a glow over the room (as it first was) */
  coverStrength: CoverStrength;
  /** how much the cover behind is blurred; and behind Liquid Glass, which is made for seeing it */
  coverBlur: Blur;
  glassBlur: Blur;
  /** light or dark is the owner's own choice, not what a look had set (saved since they were parted) */
  ownScheme: boolean;
  /** the live background, which moves while music plays (lib/dance.ts): each look's own, once it's been switched there (one of
   *  your own: by its id). Off unless asked for, but in Aurora, which moves unless it's switched off */
  liveBy: Record<string, boolean>;
  /** Liquid Glass stands still until it's asked to move: on from before that counts for nothing (the owner's ask) */
  glassAsked: true;
  /** an album or playlist that's open, in nibify or on Spotify's own page (an artist's too), is in its own cover's colours; off, in the playing one's, till the track changes */
  openedOwn: boolean;
  /** how much it moves, 0 (barely) to 100 (strong); 50 is nibify's own */
  liveStrength: number;
  /** locking an album opens the full-screen player (#7) */
  lockFullScreen: boolean;
  /** playlists can be locked too, not only albums (#7) */
  lockPlaylists: boolean;
  /** the columns left out of an open album, and of an open playlist */
  albumWithout: SongColumn[];
  listWithout: SongColumn[];
  /** how often you've played each is off until it's asked for (the owner's ask) */
  playsAsked: true;
  /** the record looks a little way out of the cover in the drop-down and nibify's own sleeve */
  recordPeeks: boolean;
  /** the bottom bar's album stands up out of it with its record beside it while none turns in the panel; off, the art is
   *  Spotify's own, as Spotify has it (the owner's ask) */
  barRecord: boolean;
  /** nibify's sleeve flies out of its slot and back (twod/pull); off, it's just there, and gone */
  sleeveFlies: boolean;
  /** Spotify's library on the left, iTunes-style (#15) */
  library: boolean;
  /** the library's folders, as Spotify has them; off, one flat list by name (#20) */
  folders: boolean;
  /** the library hides at the window's left edge and slides out when the pointer comes near it (the owner's ask) */
  libraryDynamic: boolean;
  /** the deck's tilt mode: follow the mouse, or stay static */
  tiltMode: TiltMode;
  /** the sleeve sits over the record on the turntable, or beside it */
  sleeveOver: boolean;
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

/** what each of the ready-made looks sets */
export const LOOKS = {
  album: { background: 'album', accent: 'album', scheme: 'auto', coverGlow: true, coverStrength: 'full' },
  glass: { background: 'album', accent: 'album', scheme: 'auto', coverGlow: true, coverStrength: 'full' },
  spotify: { background: 'spotify', accent: 'spotify', scheme: 'dark', coverGlow: false, coverStrength: 'full' },
} as const;
const setBy = (look: Exclude<Look, 'custom'>): Partial<Settings> => {
  const t = themeOf(look);
  return t ? { background: 'custom', backgroundColour: t[t.scheme].ground, accent: 'custom', accentColour: t[t.scheme].accent, scheme: t.scheme, coverGlow: false, coverStrength: 'full' } : LOOKS[look as keyof typeof LOOKS];
};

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
    (['album', 'glass', 'spotify', ...THEME_NAMES, 'custom'] as const).find((l) => l === saved.look) ?? (Object.keys(LOOKS) as ('album' | 'spotify')[]).find((l) => Object.entries(LOOKS[l]).every(([k, v]) => now[k as keyof typeof now] === v)) ?? 'custom';
  // (until light or dark could be chosen under every look, the look had set it)
  const chosen: RoomScheme = saved.ownScheme || look === 'custom' ? scheme : 'auto';
  const opensOr = (how: unknown, or: AlbumOpens): AlbumOpens => ALBUM_OPENS.find(([o]) => o === how)?.[0] ?? or;
  const opens = saved.opensAsked === true || saved.albumOpens === 'pull' ? opensOr(saved.albumOpens, 'sleeve') : 'sleeve';
  const own = Array.isArray(saved.own) ? saved.own.map(cleanOwn).filter((o) => !!o) : [];
  return {
    look,
    design: cleanDesign(saved.design),
    own,
    ownNow: own.find((o) => o.id === saved.ownNow)?.id ?? null,
    background,
    backgroundColour: hexOr(saved.backgroundColour, '#2a3550'),
    accent,
    accentColour: hexOr(saved.accentColour, '#d6a84e'),
    scheme: chosen,
    home: saved.home === 'spotify' ? 'spotify' : 'nibify',
    nibLinks: saved.nibLinks !== false,
    // (the one there is now, whichever was kept)
    player: 'modified',
    albumOpens: opens,
    listOpens: opensOr(saved.listOpens, opens),
    opensLinked: saved.opensLinked !== false,
    opensAsked: true,
    perRow: perRowOf(saved.perRow),
    // (before, one count did for both)
    perRowAlbums: perRowOf(saved.perRowAlbums ?? saved.perRow),
    rowsLinked: saved.rowsLinked === true,
    labels: saved.labels === 'hover' ? 'hover' : 'under',
    // (shuffled until one is picked. Stained glass saved before it was noted who picked it was most likely just the
    // one it came with)
    press: PRESSES.includes(saved.press as Press) && (saved.press !== 'glass' || saved.pressPicked === true) ? (saved.press as Press) : 'random',
    pressPicked: saved.pressPicked === true,
    randomFrom: pressesOf(saved.randomFrom, saved.pressesKnown),
    pressesKnown: PRESSES.length,
    pressFor: Object.fromEntries(Object.entries(saved.pressFor ?? {}).filter(([, p]) => PRESSES.includes(p))),
    labelStyle: saved.labelStyle === 'art' ? 'art' : 'ring',
    fullCanvas: saved.fullCanvasAsked === true && FULL_CANVAS.some(([id]) => id === saved.fullCanvas) ? saved.fullCanvas! : 'off',
    fullCanvasAsked: true,
    canvasLow: saved.canvasLow === true,
    canvasLook: CANVAS_LOOKS.some(([id]) => id === saved.canvasLook) ? saved.canvasLook! : 'soft',
    wholeScreen: saved.wholeScreen === true,
    coverLine: saved.coverLine === true && saved.coverLineAsked === true,
    coverLineAsked: true,
    vinylSound: saved.vinylSound === 'soft' || saved.vinylSound === 'worn' ? saved.vinylSound : 'off',
    recordGlow: saved.recordGlow === 'off' || saved.recordGlow === 'strong' ? saved.recordGlow : 'soft',
    singles45: saved.singles45 === true,
    // (the turntable as the owner has it, for one who has chosen none: a soft glow, a black arm, an acrylic deck)
    arm: ARMS.find((a) => a === saved.arm) ?? 'black',
    armShape: saved.armShape === 'straight' ? 'straight' : 'curved',
    deck: DECKS.find((d) => d === saved.deck) ?? 'acrylic',
    startMode: saved.startMode === 'intentional' ? 'intentional' : 'free',
    // (always the pop-up now: with Intentional on you're always asked, the owner's ask. The other is out of Settings)
    lockAsk: 'popup',
    coverGlow,
    coverStrength,
    coverBlur: BLURS.find((b) => b === saved.coverBlur) ?? 'deep',
    glassBlur: BLURS.find((b) => b === saved.glassBlur) ?? 'clear',
    liveBy: Object.fromEntries(Object.entries((saved.liveBy as object | undefined) ?? {}).filter(([k, on]) => typeof on === 'boolean' && (k !== 'glass' || saved.glassAsked === true))),
    glassAsked: true,
    openedOwn: saved.openedOwn !== false,
    liveStrength: typeof saved.liveStrength === 'number' ? Math.min(100, Math.max(0, saved.liveStrength)) : 50,
    lockFullScreen: saved.lockFullScreen !== false,
    lockPlaylists: saved.lockPlaylists === true,
    albumWithout: columnsOff(saved.albumWithout, saved.playsAsked === true),
    listWithout: columnsOff(saved.listWithout, saved.playsAsked === true),
    playsAsked: true,
    recordPeeks: saved.recordPeeks === true,
    barRecord: saved.barRecord === true,
    sleeveFlies: saved.sleeveFlies === true && saved.opensAsked === true,
    library: saved.library === true,
    folders: saved.folders !== false,
    libraryDynamic: saved.libraryDynamic === true,
    tiltMode: saved.tiltMode === 'static' ? 'static' : 'mouse',
    sleeveOver: saved.sleeveOver !== false,
    canvasVideo: saved.canvasVideo !== false,
    panelTurntable: saved.panelTurntable !== false,
    // (a theme is as it is now, whatever it was when it was picked)
    ...(themeOf(look) ? { ...setBy(look as Exclude<Look, 'custom'>), scheme: chosen } : {}),
    ownScheme: true,
  };
}

export const settings = $state<Settings>(loadSettings());

/** what a theme of your own is made of, as Settings has it now */
export const ownParts = (): OwnParts => {
  const { design, background, backgroundColour, accent, accentColour, coverGlow, coverStrength, coverBlur } = $state.snapshot(settings);
  return { design, background, backgroundColour, accent, accentColour, coverGlow, coverStrength, coverBlur };
};
/** Custom has a theme of your own it's kept in, from the first. */
function keepOwn(): void {
  const i = settings.own.findIndex((o) => o.id === settings.ownNow);
  if (i >= 0) Object.assign(settings.own[i]!, ownParts());
  else {
    const id = newId();
    settings.own.push({ id, name: nextName(), ...ownParts() });
    settings.ownNow = id;
  }
}
/** My theme, My theme 2, … */
export function nextName(base = 'My theme'): string {
  const names = new Set(settings.own.map((o) => o.name));
  let n = 1;
  while (names.has(n > 1 ? `${base} ${n}` : base)) n++;
  return n > 1 ? `${base} ${n}` : base;
}

export function save(): void {
  if (settings.look === 'custom') keepOwn();
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...settings }));
  } catch {
    // (no storage: it just won't be remembered)
  }
}

/** a theme of your own's parts, to be put on */
export function partsOf(id: string): OwnParts {
  const { id: _, name: __, ...parts } = $state.snapshot(settings.own.find((o) => o.id === id)!);
  return parts;
}
/** A ready-made look sets every part of it; Custom keeps the parts as they are, to be set one by one. */
export function setLook(look: Look): void {
  const from = settings.look;
  settings.look = look;
  // (Custom: the last theme of your own; the first is made of the look there was)
  if (look === 'custom' && from !== 'custom') Object.assign(settings, settings.own.some((o) => o.id === settings.ownNow) ? partsOf(settings.ownNow!) : { ...madeAs(from), coverBlur: from === 'glass' ? settings.glassBlur : settings.coverBlur });
  // (light or dark is a choice of its own, kept from look to look; Automatic is what each look is by itself)
  if (look !== 'custom') Object.assign(settings, { ...setBy(look), scheme: settings.scheme });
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

export function setPlayer(player: PlayerPlace): void {
  settings.player = player;
  save();
}
export function setRecordPeeks(recordPeeks: boolean): void {
  settings.recordPeeks = recordPeeks;
  save();
}
export function setBarRecord(barRecord: boolean): void {
  settings.barRecord = barRecord;
  save();
}
export function flipColumn(of: 'albumWithout' | 'listWithout', column: SongColumn): void {
  settings[of] = settings[of].includes(column) ? settings[of].filter((c) => c !== column) : [...settings[of], column];
  save();
}
export function setHome(home: HomePage): void {
  settings.home = home;
  save();
}
export function setNibLinks(nibLinks: boolean): void {
  settings.nibLinks = nibLinks;
  save();
}
/** How an album opens, or a playlist; both while they are kept the same. */
export function setAlbumOpens(how: AlbumOpens, of: 'playlists' | 'albums' = 'albums'): void {
  if (of === 'albums' || settings.opensLinked) settings.albumOpens = how;
  if (of === 'playlists' || settings.opensLinked) settings.listOpens = how;
  save();
}
/** Keeps the two the same, or lets each have its own. Joined, playlists open as albums do. */
export function setOpensLinked(opensLinked: boolean): void {
  settings.opensLinked = opensLinked;
  if (opensLinked) settings.listOpens = settings.albumOpens;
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
export function setSleeveFlies(sleeveFlies: boolean): void {
  settings.sleeveFlies = sleeveFlies;
  save();
}
export function setCoverLine(coverLine: boolean): void {
  settings.coverLine = coverLine;
  save();
}
export function setCanvasLook(canvasLook: CanvasLook): void {
  settings.canvasLook = canvasLook;
  save();
}
export function setCanvasLow(canvasLow: boolean): void {
  settings.canvasLow = canvasLow;
  save();
}
export function setWholeScreen(wholeScreen: boolean): void {
  settings.wholeScreen = wholeScreen;
  save();
}
export function setFullCanvas(fullCanvas: FullCanvas): void {
  settings.fullCanvas = fullCanvas;
  save();
}
export function setVinylSound(vinylSound: VinylSound): void {
  settings.vinylSound = vinylSound;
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
export function setArmShape(shape: ArmShape): void {
  settings.armShape = shape;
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
/** the blur of the look there is now */
export const blurNow = (): Blur => (settings.look === 'glass' ? settings.glassBlur : settings.coverBlur);
export function setCoverBlur(blur: Blur): void {
  settings[settings.look === 'glass' ? 'glassBlur' : 'coverBlur'] = blur;
  save();
}
export function setOpenedOwn(openedOwn: boolean): void {
  settings.openedOwn = openedOwn;
  save();
}
const liveKey = (): string => (settings.look === 'custom' && settings.ownNow) || settings.look;
/** Does the background move in the look there is now? */
export const liveNow = (): boolean => settings.liveBy[liveKey()] ?? (settings.look === 'custom' ? settings.design?.behind : settings.look) === 'midnight';
export function setCoverMoves(on: boolean): void {
  settings.liveBy = { ...settings.liveBy, [liveKey()]: on };
  save();
}
export function setLiveStrength(liveStrength: number): void {
  settings.liveStrength = Math.min(100, Math.max(0, Math.round(liveStrength)));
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
/** How this one opens, an album or a playlist, as Settings says ('page' is Spotify's own). */
export const opensNow = (uri: string): Exclude<AlbumOpens, 'pull'> | 'page' => {
  const how = uri.startsWith('spotify:playlist:') ? settings.listOpens : settings.albumOpens;
  return how === 'pull' ? 'page' : how;
};
export function setLibrary(library: boolean): void {
  settings.library = library;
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
export function setTiltMode(tiltMode: TiltMode): void {
  settings.tiltMode = tiltMode;
  save();
}
export function setSleeveOver(sleeveOver: boolean): void {
  settings.sleeveOver = sleeveOver;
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
