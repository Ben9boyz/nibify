// The room on the page: nibify-old's lib/light.svelte.ts (startClockLight, startGlow, startGround), in one, on
// nibify.css's --nib-* tokens. The rules are in light.ts (the clock, the record's glow) and ground.ts (the room a
// cover gives).
//  - the clock lights the room (--nib-bg, --nib-glow from --nib-gx --nib-gy), looked at again every few minutes and
//    when Spotify comes back to the front
//  - the record's glow (--nib-amb) takes the playing cover's main colour, warm brass with nothing playing
//  - the room's ground, surfaces, text and accent take the playing cover's colours, or Spotify's, nibify's own (lit by
//    the clock) or a colour of your own, as Settings says; the accent too. Between songs the last room holds for a
//    moment, so it never flashes
//  - Settings can also hold the room light or dark (nibify's own): the cover's colours, at that lightness
import { auraColour, auraOf, type Aura } from './aura';
import { dance, danceAt, danceBy, danceOf, danceTo, danceWas } from './dance';
import { every } from './beat';
import { flushSync, untrack } from 'svelte';
import { behind, coverBehind, coverColours, type Look } from './coverColours';
import { isTalk } from './talk';
import { lookFor } from './pictures';
import { timed } from './lag';
import { apart, SEEN, turnText } from './textTurn';
import { composite, contrast, groundFor, overCover, type CoverTone, type Ground } from './ground';
import { glowFor, hourNow, lightAt } from './light';
import type { Blur } from './grade';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { lightness } from './palette';
import { glassLooks, layGlass } from './liquid';
import { blurNow, liveNow, settings as roomSettings, type Look as RoomLook, type Settings, type RoomScheme } from './settings.svelte';
import { sceneOf, sceneReady } from './scenes';
import { blendOf } from './blend';
import { themeMade, type Design, type OwnTheme } from './design';
import { onceDrawn } from './focus';
import { filed, skinOf, textureIn } from './skin';
import { MATERIAL, textureOf } from './textures';
import { isPainted, sideOf, themeOf, THEMES, type Painted, type Side } from './themes';

export { loadSettings, settings as roomSettings, setBackground, setAccent, setRoomScheme } from './settings.svelte';
export type { Background, Accent, RoomScheme } from './settings.svelte';

/** groundFor's line between a light cover and a dark one */
const LIGHT_COVER = 0.6;
/** the room with no cover when it's held light: nibify's cream, brass for its accent */
const CREAM: CoverTone = { main: '#efe6d6', accent: '#d6a84e', light: 0.85 };

/** what a look has where. Custom has each from where its design says (lib/design.ts), any other all from itself */
type Of = { look?: RoomLook; design?: Design; coverGlow?: boolean };
const madeOf = (s: Of): Design | null => (s.look === 'custom' && s.design) || null;
/** …and what the window's parts are made of, in a painted theme too (lib/design.ts) */
const partsMade = (s: Of): Design | null => madeOf(s) ?? themeMade(s.look ?? '');
/** whose colours the room is in; 'custom': the background and the accent as they're picked */
const coloursIn = (s: Of): string => (s.look === 'custom' ? (s.design?.colours ?? 'custom') : (s.look ?? 'album'));
/** …and whether that theme takes its accent from the album */
const follows = (whose: string): boolean => !!themeOf(whose)?.follows;
/** the scene behind it */
const stageIn = (s: Of): Painted | null => {
  const of = s.look === 'custom' ? s.design?.behind : s.look;
  return of && isPainted(of) ? of : null;
};
/** a picture that's no scene: the album's cover blurred, or your colours run into each other; and the two its text may lie over */
function backIn(s: Of, look: Look | null, scheme: 'dark' | 'light'): { blur: string | null; shows: [string, string] | null } {
  const made = madeOf(s);
  if (made?.behind === 'blend') return blendOf(made.blend);
  return s.coverGlow && (!made || made.behind === 'cover') && !stageIn(s) ? behind(look, scheme) : { blur: null, shows: null };
}
const glassIn = (s: Of): boolean => s.look === 'glass' || madeOf(s)?.parts.panels === 'glass';
/** nothing of the album lies behind it: a scene, a plain colour, or colours of your own */
export const ownBehind = (s: Of): boolean => (s.look === 'custom' ? s.design?.behind !== 'cover' : s.look === 'spotify' || !!themeOf(s.look ?? ''));
/** something behind it can move */
export const canMove = (s: Of): boolean => !!stageIn(s) || madeOf(s)?.behind === 'blend' || (!!s.coverGlow && !ownBehind(s));
/** more of the room's own colour over it all, if it's asked for */
const dimmed = (veil: number, s: Of): number => veil + (1 - veil) * ((madeOf(s)?.dim ?? 0) / 100);
/** the album's light in a scene, as much of it as is asked for */
const lightOf = (look: Look | null, s: Of): Aura | null => {
  const aura = auraOf(look?.lights);
  const k = (madeOf(s)?.tint ?? 100) / 100;
  return aura && k ? { ...aura, much: +(aura.much * k).toFixed(2) } : null;
};

/** below this chroma (0–1) a colour reads as grey */
const GREYISH = 0.12;
const chroma = (h: string): number => {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (Math.max(...v) - Math.min(...v)) / 255;
};

/** The room for a cover's tone (null: no cover, or following the clock) and the light/dark setting. Null: the
 *  clock's room, which is dark. Held light or dark, the cover keeps its colours and only its lightness is set. */
export function roomFor(tone: CoverTone | null, scheme: RoomScheme, s: Pick<Choice, 'background' | 'look' | 'design'> = { background: 'album' }): Ground | null {
  const whose = coloursIn(s);
  const side = sideOf(whose, scheme);
  const theirs = whose === 'spotify' ? SPOTIFYS[scheme === 'light' ? 'light' : 'dark'] : side && roomOfSide(whose, side);
  if (theirs) return tone && (madeOf(s)?.accentToo || (follows(whose) && tone.accent !== side!.accent)) ? { ...theirs, ...accentOn(theirs, tone.accent) } : theirs;
  if (scheme === 'auto') return groundFor(tone);
  if (!tone) return scheme === 'light' ? groundFor(CREAM) : null;
  const light = scheme === 'light' ? Math.max(tone.light, LIGHT_COVER) : Math.min(tone.light, LIGHT_COVER - 0.01);
  // a mostly black (or white, or grey) cover would give every held room the same grey: its tint comes from its
  // liveliest colour instead, so each album still colours the room. Only an album's: Spotify's black, or a grey you
  // picked, stays as it is, whatever the accent (it went Spotify green)
  const main = s.background === 'album' && chroma(tone.main) < GREYISH && chroma(tone.accent) >= GREYISH ? tone.accent : tone.main;
  return groundFor({ ...tone, main, light });
}

/** Spotify's own colours: its near-black (or, held light, near-white) and its green */
export const SPOTIFY_GREEN = '#1ed760';
export const SPOTIFY_BLACK = '#121212';
const SPOTIFY_DARK: CoverTone = { main: SPOTIFY_BLACK, accent: SPOTIFY_GREEN, light: 0.07 };
const SPOTIFY_LIGHT: CoverTone = { main: '#f6f6f6', accent: SPOTIFY_GREEN, light: 0.96 };
type Now = Side & { scheme: 'light' | 'dark' };
/** Spotify's look, with its own colours as they are: nothing worked out, or its green came out lighter and its black grey */
const spotifys = (g: Omit<Ground, 'danger' | 'line' | 'glass' | 'glass2' | 'amb' | 'glow'>, ink: string): Ground => ({
  ...g,
  danger: g.scheme === 'dark' ? '#f15e6c' : '#cd1a2b',
  line: `rgba(${ink}, 0.1)`,
  glass: `rgba(${ink}, 0.07)`,
  glass2: `rgba(${ink}, 0.12)`,
  amb: '0%',
  glow: '0%',
});
const SPOTIFYS = {
  dark: spotifys({ scheme: 'dark', ground: SPOTIFY_BLACK, surface: '#1f1f1f', raised: '#282828', ink: '#ffffff', muted: '#b3b3b3', accent: SPOTIFY_GREEN, onAccent: '#000000', strong: '#ffffff', onStrong: '#000000', shade: '#000000' }, '255, 255, 255'),
  // (its green can't be read on white: the darker one it writes with there)
  light: spotifys({ scheme: 'light', ground: '#ffffff', surface: '#f5f5f5', raised: '#ffffff', ink: '#000000', muted: '#5e5e5e', accent: '#107434', onAccent: '#ffffff', strong: '#000000', onStrong: '#ffffff', shade: '#ffffff' }, '0, 0, 0'),
};
/** A plain theme's room: its two colours as they are too, and every tone between them a step from the ground to its ink */
function plainRoom({ ground, accent, scheme }: Now): Ground {
  const dark = scheme === 'dark';
  const ink = composite(accent, 0.05, dark ? '#f7f7f8' : '#141416');
  const step = (k: number) => composite(ink, k, ground);
  const on = contrast('#ffffff', accent) > 4.5 ? '#ffffff' : '#111113';
  return {
    ...spotifys({ scheme, ground, surface: dark ? step(0.07) : composite('#ffffff', 0.45, ground), raised: dark ? step(0.12) : composite('#ffffff', 0.7, ground), ink, muted: step(dark ? 0.66 : 0.7), accent, onAccent: on, strong: ink, onStrong: ground, shade: dark ? '#000000' : '#ffffff' }, dark ? '255, 255, 255' : '0, 0, 0'),
  };
}
/** a theme's room, in the version it's in */
const roomOfSide = (look: string, side: Now) => (isPainted(look) ? groundFor(toneOfSide(side)) : plainRoom(side));
/** another accent in it, made to be read there */
function accentOn(g: Ground, accent: string): Pick<Ground, 'accent' | 'onAccent'> {
  const on = groundFor({ main: g.ground, accent, light: g.scheme === 'light' ? Math.max(lightness(g.ground), LIGHT_COVER) : Math.min(lightness(g.ground), LIGHT_COVER - 0.01) })!;
  return { accent: on.accent, onAccent: on.onAccent };
}
/** nibify's own dark room (nibify.css), for working out a picked accent on it */
const NIBIFY: CoverTone = { main: '#292420', accent: '#d6a84e', light: 0.15 };

/** nibify's own room as nibify.css has it, where no cover's colours are put on the window */
const PLAIN = { ground: '#292420', ink: '#f3ece1', muted: '#b9ad9e' };
/** how much the room's colour veils the cover behind it, at least (nibify.css --nib-veil, --nib-page-veil) */
const VEIL = { full: { room: 0.45, page: 0.6 }, faint: { room: 0.7, page: 0.82 } };
/** …and on the two pieces of it that move (lib/dance.ts): thinner, so they're seen; as much as the text needs all the same */
const DANCE_VEIL = 0.55;
/** how much of the live picture is a stream of the cover's colours, and how much the cover itself (lib/live.ts) */
const FLOW: Record<Blur, number> = { deep: 1, light: 0.45, clear: 0 };
/** Liquid Glass: next to none on the room, where only the glass itself lies; its panes carry what the text needs (at least) */
const GLASS_VEIL = { room: 0.04, pane: { dark: 0.06, light: 0.14 } };
/** dark glass dims what's behind it this much (nibify.css --nib-pane-tone) */
const GLASS_DIMS = 0.88;
/** and the tone over the art behind it all, as nibify.css --nib-tone has it: how it looks where text lies on it */
const glassTone = (art: string, room: string, dark: boolean): string =>
  dark ? composite('#000000', 1 - GLASS_DIMS, composite(composite(room, 0.5, '#000000'), 0.46, art)) : composite(room, 0.42, art);
/** …and next to none on a theme's scene, which is painted for text to lie on (lib/scenes.ts); a record's page is quieter */
const SCENE_VEIL = { room: 0.1, page: 0.42 };
/** the themes' scenes, painted (lib/scenes.ts); their plain slopes of colour (themes.ts) until then, and where the card can't */
type Version = `${Painted} ${'light' | 'dark'}`;
let scenes = $state.raw<Partial<Record<Version, string>>>({});
const backdropOf = (stage: Painted, scheme: 'light' | 'dark'): string => {
  const url = scenes[`${stage} ${scheme}`];
  return url ? `url("${url}")` : THEMES[stage][scheme].backdrop!;
};
/** a room's veil over colours of your own: they're there to be seen */
const BLEND_VEIL = { room: 0.12, page: 0.45 };
const toneOfSide = (t: Now): CoverTone => ({ calm: true, main: t.ground, accent: t.accent, light: t.scheme === 'light' ? Math.max(lightness(t.ground), LIGHT_COVER) : Math.min(lightness(t.ground), LIGHT_COVER - 0.01) });
/** the theme's scene in the playing album's light, where the card can (the window's) */
let lit = $state.raw<{ of: Version; url: string } | null>(null);
/** as large as the screen */
function sceneSize(theme: Painted): [wide: number, high: number] {
  const [w, h] = [screen.width || 1920, screen.height || 1080];
  const wide = Math.min(theme === 'starlight' ? 3840 : 2560, Math.max(1280, Math.round(w * (devicePixelRatio || 1))));
  return [wide, Math.round(wide * Math.min(0.75, Math.max(0.4, h / w)))];
}
/** One an open record lies on, and the still one under a live background, which is seen for a moment at most: a quarter of the
 *  work for each album. Soft light looks the same at any size; stars don't. */
const softSize = (theme: Painted): [wide: number, high: number] => (theme === 'starlight' ? sceneSize(theme) : [1280, 720]);
/** …and in an album's light behind the window */
const litSize = (theme: Painted) => (liveNow() ? softSize(theme) : sceneSize(theme));
/** The theme's scene in the light of the album that plays next, painted while there's time (ahead.ts): as it comes on, its
 *  scene comes with its colours. Set after them, the whole window was styled twice for every song. */
export async function sceneAhead(look: Look): Promise<void> {
  const stage = stageIn(roomSettings);
  const how = canvasDark ? 'dark' : (sideOf(coloursIn(roomSettings), roomSettings.scheme)?.scheme ?? schemeNow);
  const aura = lightOf(look, roomSettings);
  if (aura && stage && scenes[`${stage} ${how}`]) await paintScene(stage, how, aura);
}
/** Paints one. */
function paintScene(theme: Painted, scheme: 'light' | 'dark', aura: Aura | null = null): Promise<string | null> {
  return sceneOf(theme, scheme, ...(aura ? litSize : sceneSize)(theme), aura).then((url) => {
    if (url && !aura && scenes[`${theme} ${scheme}`] !== url) scenes = { ...scenes, [`${theme} ${scheme}`]: url };
    return url;
  });
}
const veilNow = () => VEIL[roomSettings.coverStrength === 'faint' ? 'faint' : 'full'];
const tempos = new Map<string, number | null>();
const percent = (v: number) => `${Math.round(v * 100)}%`;

type Choice = Pick<Settings, 'background' | 'backgroundColour' | 'accent' | 'accentColour' | 'scheme'> & { look?: RoomLook; design?: Design };

/** The tone the room is made from, from the playing cover's (null: none) and Settings's background and accent.
 *  Null: nibify's own room (the clock's), which is also what an album background gives with nothing playing. */
export function chosenTone(cover: CoverTone | null, s: Choice): CoverTone | null {
  const whose = coloursIn(s);
  const side = sideOf(whose, s.scheme);
  const accentOf = (own: string) => (s.accent === 'spotify' ? SPOTIFY_GREEN : s.accent === 'custom' ? s.accentColour : (cover?.accent ?? own));
  if (side) {
    const own = toneOfSide(side);
    if (madeOf(s)?.accentToo) return { ...own, accent: accentOf(side.accent), calm: false };
    return follows(whose) && cover && chroma(cover.accent) >= GREYISH ? { ...own, accent: cover.accent, calm: false } : own;
  }
  if (s.look === 'custom' && whose === 'spotify') {
    const own = s.scheme === 'light' ? SPOTIFY_LIGHT : SPOTIFY_DARK;
    return madeOf(s)?.accentToo ? { ...own, accent: accentOf(own.accent) } : own;
  }
  const base: CoverTone | null =
    s.background === 'album'
      ? cover
      : s.background === 'spotify'
        ? s.scheme === 'light' ? SPOTIFY_LIGHT : SPOTIFY_DARK
        : s.background === 'custom'
          ? { main: s.backgroundColour, accent: s.backgroundColour, light: lightness(s.backgroundColour) }
          : null;
  if (!base) return null;
  return { ...base, accent: accentOf(base.accent) };
}

/** On nibify's own room, the accent picked (Spotify's green or yours), made readable there; null: its own brass. */
export function accentOnNibify(s: Choice): { accent: string; onAccent: string } | null {
  if (s.accent === 'album') return null;
  const g = groundFor({ ...NIBIFY, accent: s.accent === 'spotify' ? SPOTIFY_GREEN : s.accentColour })!;
  return { accent: g.accent, onAccent: g.onAccent };
}

/** The room a ready-made look gives, for a picture of it; null for Album and Custom, which have none of their own. */
export function groundOfLook(look: RoomLook, scheme: RoomScheme = 'auto'): Ground | null {
  const side = sideOf(look, scheme);
  return side ? roomOfSide(look, side) : look === 'spotify' ? SPOTIFYS[scheme === 'light' ? 'light' : 'dark'] : null;
}

/** The room a theme of your own gives, for the same. */
export const groundOfOwn = (own: OwnTheme, cover: CoverTone | null, scheme: RoomScheme): Ground | null => {
  const s = { ...own, scheme, look: 'custom' as const };
  return roomFor(chosenTone(cover, s), scheme, s);
};

const EVERY_MS = 5 * 60_000;
/** how long the last record's room stays when Spotify reports no cover (it does, for a moment, between songs) */
const HOLD_MS = 1500;
/** how often the cover is read again */
const TICK_MS = 500;

/** each of the room's colours, and the nibify.css token it goes to */
const TOKENS: [Exclude<keyof Ground, 'scheme'>, string][] = [
  ['ground', '--nib-room'],
  ['surface', '--nib-panel'],
  ['raised', '--nib-raised'],
  ['ink', '--nib-ink'],
  ['muted', '--nib-muted'],
  ['accent', '--nib-brass'],
  ['onAccent', '--nib-on-brass'],
  ['danger', '--nib-danger'],
  ['strong', '--nib-cream'],
  ['onStrong', '--nib-on-cream'],
  ['shade', '--nib-shade'],
  ['line', '--nib-line'],
  ['glass', '--nib-glass'],
  ['glass2', '--nib-glass2'],
  ['amb', '--nib-amb-k'],
  ['glow', '--nib-glow-k'],
];
/** how much the cover is to be blurred: where it isn't what's behind, there's no waiting for a clear one */
const blurHere = () => (roomSettings.coverGlow && !ownBehind(roomSettings) ? blurNow() : 'deep');
/** A cover's colours, and it blurred as much as Settings says */
export const coverNow = (url: string): Promise<Look | null> => {
  const blur = untrack(blurHere);
  return blur === 'deep' ? coverColours(url) : coverBehind(url, blur);
};

/** the same room held dark: a theme has its own dark version */
const darkOf = (cover: CoverTone | null, tone: CoverTone) => roomFor(chosenTone(cover, { ...roomSettings, scheme: 'dark' }) ?? tone, 'dark', roomSettings);

/** a cover, and the scene in its light, that take longer than this aren't waited for: the theme's own is there, and they come
 *  over it */
const SCENE_MS = 250;
/** A record's own room, for one page of it rather than the window (the album or playlist turned over into its
 *  page, #6): every room token, the dark room Spotify's own parts want, and the sleeve's ground and ink, from its
 *  cover, held light or dark as Settings says. Set on an element, they colour only what's in it. Null: no cover
 *  colours to be read. `late`: told the rest, where a theme's didn't wait for it. */
export async function ownRoom(image: string, read: (url: string) => Promise<Look | null> = coverNow, late?: (room: Own) => void): Promise<Own | null> {
  // (a plain theme goes by no cover: nothing to wait for)
  if (themeOf(roomSettings.look) && !stageIn(roomSettings)) return roomOf(null);
  const whole = read(image).catch(() => null).then((look) => {
    if (late) void look?.rest?.then(async (all) => {
      const room = all && (await roomOf(all));
      if (room) late(room);
    });
    return roomOf(look);
  });
  if (!isPainted(roomSettings.look)) return whole;
  const soon = await Promise.race([whole, new Promise<undefined>((done) => setTimeout(done, SCENE_MS))]);
  if (soon !== undefined) return soon;
  void whole.then((room) => room && late?.(room));
  return roomOf(null);
}
/** … from what was read of its cover */
async function roomOf(look: Look | null): Promise<Own | null> {
  const stage = stageIn(roomSettings);
  const tone = chosenTone(look?.tone ?? null, roomSettings);
  const g = tone && roomFor(tone, roomSettings.scheme, roomSettings);
  const dark = tone && darkOf(look?.tone ?? null, tone);
  if (!g || !dark) return null;
  const vars: Record<string, string> = {};
  for (const [name, k] of TOKENS) vars[k] = g[name];
  vars['--nib-dark-room'] = dark.ground;
  vars['--nib-dark-panel'] = dark.surface;
  vars['--nib-sleeve-ground'] = g.scheme === 'light' ? g.ground : dark.ground;
  // fixed colour: white ink on the dark sleeve, as Spotify's pages are made for
  vars['--nib-sleeve-ink'] = g.scheme === 'light' ? g.ink : 'white';
  // its own cover, blurred, as the page's background (nibify.css), as the playing one is the room's
  const back = backIn(roomSettings, look, g.scheme);
  if (back.blur) {
    vars['--nib-page-cover'] = `url("${back.blur}")`;
    // (its quiet text read where the cover shows through)
    if (back.shows) {
      const over = overCover(g, back.shows, madeOf(roomSettings)?.behind === 'blend' ? BLEND_VEIL.page : veilNow().page);
      vars['--nib-muted'] = over.muted;
      vars['--nib-page-veil'] = percent(dimmed(over.veil, roomSettings));
    }
  }
  if (stage) {
    const over = overCover(g, THEMES[stage][g.scheme].shows!, SCENE_VEIL.page);
    // (in the light of its own cover, as the window's is in the playing one's: small, it lies under a veil; the stars alone are sharp)
    const aura = scenes[`${stage} ${g.scheme}`] ? lightOf(look, roomSettings) : null;
    const own = aura && (await sceneOf(stage, g.scheme, ...softSize(stage), aura));
    vars['--nib-page-cover'] = own ? `url("${own}")` : backdropOf(stage, g.scheme);
    vars['--nib-muted'] = over.muted;
    vars['--nib-page-veil'] = percent(dimmed(over.veil, roomSettings));
  }
  return { scheme: g.scheme, vars };
}

/** whether it's light or dark now */
let schemeNow = $state<'light' | 'dark'>('dark');
export const roomSide = (): 'light' | 'dark' => schemeNow;
/** the tone the window's room is made from now, for a part of it held light or dark (heldRoom) */
let toneNow: CoverTone | null = null;
export const HELD_KEYS = TOKENS.map(([, k]) => k);
/** The room's colours now, held light or dark whatever the room is: for a part that lies on something else than the
 *  room (the Canvas video, lib/overCanvas.ts: always dark, its text white). */
export function heldRoom(scheme: 'light' | 'dark'): Record<string, string> {
  const own = sideOf(coloursIn(roomSettings), scheme);
  const g = roomFor(own ? { ...toneOfSide(own), ...((madeOf(roomSettings)?.accentToo || follows(coloursIn(roomSettings))) && toneNow ? { accent: toneNow.accent, calm: false } : {}) } : (toneNow ?? (scheme === 'dark' ? NIBIFY : null)), scheme, roomSettings)!;
  return Object.fromEntries(TOKENS.map(([name, k]) => [k, g[name]]));
}

interface Own {
  scheme: 'light' | 'dark';
  vars: Record<string, string>;
}
/** records' own rooms, read ahead (as a record is taken out) so its page has them the moment it shows */
type Read = 'reading' | 'unreadable' | 'no blur' | 'blur';
const pageRooms = new Map<string, { room: Own | null; image: string; read: Read; at: number; ready: Promise<Own | null> }>();
/** how long a cover that couldn't be read is left alone */
const UNREAD_MS = 10_000;
const pageKey = (uri: string) => {
  const s = roomSettings;
  const stage = stageIn(s);
  const made = madeOf(s);
  return [uri, s.look, stage && !!scenes[`${stage} dark`] + `${!!scenes[`${stage} light`]}`, made && [made.colours, made.accentToo, made.behind, ...made.blend, made.dim], s.scheme, s.coverGlow, blurNow(), s.background, s.backgroundColour, s.accent, s.accentColour].join('|');
};

/** Starts reading a record's own room from its cover (once; again if Settings changes), and returns when it's
 *  read. */
export function warmPage(uri: string, image: string): Promise<Own | null> {
  const key = pageKey(uri);
  const known = pageRooms.get(key);
  // (read again only for another picture: a cover that couldn't be read isn't tried over and over, only once in a while, but the page's
  // own picture, once it has loaded, is)
  if (known && (known.room || (known.image === image && Date.now() - known.at < UNREAD_MS))) return known.ready;
  pageRooms.delete(key);
  const entry: { room: Own | null; image: string; read: Read; at: number; ready: Promise<Own | null> } = { room: null, image, read: 'reading', at: Date.now(), ready: Promise.resolve(null) };
  // (what the picture came to, for the page report: a host that doesn't allow reading it gives nothing)
  const tracked = (url: string) =>
    coverNow(url).then((look) => {
      entry.read = !look ? 'unreadable' : look.blur ? 'blur' : 'no blur';
      return look;
    });
  entry.ready = ownRoom(image, tracked, (room) => {
    // (come after it was opened: faded over to)
    entry.room = room;
    entry.ready = Promise.resolve(room);
    if (pageRooms.get(key) !== entry) return;
    for (const [el, of] of dressed) if (el.isConnected && pageKey(dressOf(of.uri, of.coverUrl)?.uri ?? '') === key) fadeTo(el, room);
  }).then((room) => (entry.room ??= room));
  pageRooms.set(key, entry);
  // (a few dozen is plenty; the oldest goes first)
  if (pageRooms.size > 40) pageRooms.delete(pageRooms.keys().next().value!);
  return entry.ready;
}
/** What the page's own picture came to, for the page report: its host (no path) and whether it could be read. */
export function pageReadNow(uri: string): { host: string; read: Read } | null {
  const e = pageRooms.get(pageKey(uri));
  if (!e) return null;
  let host = '?';
  try {
    host = new URL(e.image).host || e.image.split(':')[0]!;
  } catch {}
  return { host, read: e.read };
}
/** A record's own room, if it has been read already. */
export const pageRoomNow = (uri: string): Own | null => pageRooms.get(pageKey(uri))?.room ?? null;

/** Puts a record's own room on an element (null takes it off). */
export function paintOwn(el: HTMLElement, own: { scheme: 'light' | 'dark'; vars: Record<string, string> } | null): void {
  if (!own) {
    for (const k of OWN_KEYS) el.style.removeProperty(k);
    el.style.removeProperty('color-scheme');
    delete el.dataset.nibPage;
    delete el.dataset.nibPicture;
    return;
  }
  for (const [k, v] of Object.entries(own.vars)) el.style.setProperty(k, v);
  el.style.colorScheme = own.scheme;
  el.dataset.nibPage = own.scheme;
  // (it has its picture behind it: the theme goes by this)
  if (own.vars['--nib-page-cover']) el.dataset.nibPicture = '';
  else delete el.dataset.nibPicture;
}
/** the records open now, and whose they are */
const dressed = new Map<HTMLElement, { uri: string; coverUrl: string }>();
/** the cover the window's room is in */
let playingImage: string | null = null;
/** Whose colours an open record is in: its own, or where Settings says so the playing one's. Null: nothing has played, so it
 *  stays in the window's, as it is. */
const dressOf = (uri: string, coverUrl: string): { uri: string; coverUrl: string } | null =>
  roomSettings.openedOwn ? { uri, coverUrl } : playingImage ? { uri: `playing ${playingImage}`, coverUrl: playingImage } : null;
/** The look changed, or with `fades` the playing record: the open records change with it (they kept what they were opened in). */
function redress(fades = false): void {
  for (const [el, { uri, coverUrl }] of dressed) {
    if (!el.isConnected) {
      dressed.delete(el);
      continue;
    }
    const of = dressOf(uri, coverUrl);
    if (!of) paintOwn(el, null);
    else
      void warmPage(of.uri, of.coverUrl).then((room) => {
        if (!room || !el.isConnected || dressed.get(el)?.uri !== uri || dressOf(uri, coverUrl)?.uri !== of.uri) return;
        const now = pageRoomNow(of.uri) ?? room;
        if (fades) fadeTo(el, now);
        else paintOwn(el, now);
      });
  }
}
/** Another record's cover is the room's. */
function playingIs(image: string): void {
  if (image === playingImage) return;
  playingImage = image;
  if (!untrack(() => roomSettings.openedOwn)) redress(true);
}
/** how long a record's colours take to come up when they were read after it was seen */
const COME_MS = 260;
/** A record in its own cover's colours: at once when they're known or read before it's first drawn. Later, what it was
 *  painted with fades off the new ones, under what's written on it (snapped to them, it flashed). */
export function dressIn(el: HTMLElement, uri: string, coverUrl: string | null): void {
  for (const was of dressed.keys()) if (!was.isConnected) dressed.delete(was);
  if (coverUrl) dressed.set(el, { uri, coverUrl });
  const of = coverUrl ? dressOf(uri, coverUrl) : { uri, coverUrl };
  const known = of && pageRoomNow(of.uri);
  paintOwn(el, known);
  if (!of?.coverUrl) return;
  let drawn = false;
  if (!known) requestAnimationFrame(() => requestAnimationFrame(() => (drawn = true)));
  void warmPage(of.uri, of.coverUrl).then((room) => {
    if (!el.isConnected || !room || room === known) return;
    // (another record plays by now, and it's in that one's)
    if (coverUrl && dressOf(uri, coverUrl)?.uri !== of.uri) return;
    if (drawn) fadeTo(el, room);
    else paintOwn(el, room);
  });
}
/** What it was painted with fades off the new colours, under what's written on it. */
function fadeTo(el: HTMLElement, room: Own): void {
  const on = !document.hidden && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? el.querySelector<HTMLElement>('.drop') : null;
  const was = on && typeof on.animate === 'function' ? document.createElement('div') : null;
  if (was) {
    const { backgroundImage, backgroundColor } = getComputedStyle(on!);
    was.className = 'nib-was';
    was.setAttribute('aria-hidden', 'true');
    Object.assign(was.style, { backgroundImage, backgroundColor });
  }
  paintOwn(el, room);
  if (!was) return;
  on!.prepend(was);
  const gone = () => was.remove();
  was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: COME_MS, easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone);
}
export const OWN_KEYS = [...TOKENS.map(([, k]) => k), '--nib-dark-room', '--nib-dark-panel', '--nib-sleeve-ground', '--nib-sleeve-ink', '--nib-page-cover', '--nib-page-veil'];

const CLOCK = ['--nib-bg', '--nib-glow', '--nib-gx', '--nib-gy'];
const DARK = ['--nib-dark-room', '--nib-dark-panel'];

export interface RoomOptions {
  /** reads a cover (tests give their own) */
  colours?: (url: string) => Promise<Look | null>;
  /** the hour of the day (tests give their own) */
  hour?: () => number;
}

/** what the room last made of the playing cover, for the report */
let seen: { cover: boolean; read: boolean; tone: boolean; blur: number | null } = { cover: false, read: false, tone: false, blur: null };

/** What the room sees, for the owner to paste back (in the lock report): whether the playing cover could be read, and
 *  whether its blurred picture made it to the window's background. No names. */
export function roomReport(): Record<string, unknown> {
  const root = document.documentElement;
  const bg = getComputedStyle(document.body).backgroundImage;
  return {
    settings: { look: roomSettings.look, background: roomSettings.background, accent: roomSettings.accent, scheme: roomSettings.scheme, coverGlow: roomSettings.coverGlow },
    seen,
    ground: root.dataset.ground ?? null,
    accent: root.style.getPropertyValue('--nib-brass') || null,
    coverVar: root.style.getPropertyValue('--nib-cover').length,
    bodyBackground: { layers: bg.split(/,(?![^(]*\))/).length, hasCover: bg.includes('data:image'), start: bg.slice(0, 60) },
  };
}

/** how long the last record's room takes to fade off the new one's */
const FADE_MS = 480;
const FADE_EASE = 'cubic-bezier(0.3, 0, 0.4, 1)';
/** songs skipped through fast: no more than this many rooms on their way off at once */
const FADING = 3;

let paintNow: string | null = null;
let looking: ReturnType<typeof setTimeout> | undefined;
/** Reads how the room is painted once it has settled: asked in the middle of a change, the browser would style the whole
 *  window just to answer. */
function notePaint(): void {
  paintNow = null;
  clearTimeout(looking);
  looking = setTimeout(() => (paintNow = getComputedStyle(document.documentElement).getPropertyValue('--nib-paint').trim()), 900);
}

/** The room as it's painted now, laid over itself to fade away: called just before the colours change, so the new ones
 *  come up under it. Painted once and only made see-through, which the graphics card does by itself. A room still on its
 *  way off stays on top of the next, so skipping through songs never jumps. */
function fadeFrom(): void {
  const root = document.documentElement;
  if (document.hidden) return;
  const host = document.querySelector('#nibify-full:not(.nib-leaving) > .full') ?? document.querySelector('.Root__top-container');
  const painted = paintNow ?? getComputedStyle(root).getPropertyValue('--nib-paint').trim();
  if (!host || !painted) return;
  const others = [...host.querySelectorAll<HTMLElement>(':scope > .nib-room-was')];
  if (others.length >= FADING) others.pop()!.remove();
  const was = document.createElement('div');
  was.className = 'nib-room-was';
  was.setAttribute('aria-hidden', 'true');
  was.style.background = painted;
  danceWas(was, root);
  // (under the ones before it, at the end of the host otherwise: Spotify's own parts keep their places)
  host.insertBefore(was, others[0] ?? null);
  const looked = glassLooks();
  const gone = () => {
    was.remove();
    looked();
  };
  was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: FADE_EASE, fill: 'forwards' }).finished.then(gone, gone);
}

/** The room changed to another record's, faded across: the background, and the text in sight with it (textTurn.ts), if
 *  `text` has it change to see: from one dark record to another it hardly does, and finding it all took 40 to 75 ms of
 *  every such change (the owner's Report). */
function across(change: () => void, text: boolean): void {
  if (document.hidden) return change();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !text) return fadeFrom(), change();
  // (the text is looked at first, while nothing is changed yet: after, the browser would lay the window out for it)
  turnText(() => (fadeFrom(), flushSync(change)), FADE_MS, FADE_EASE);
}

/** The room changed in Settings: faded over to, as from song to song. */
export const changeRoom = (change: () => void): void => across(change, true);

/** `#rrggbb` as the browser would write it */
const rgbOf = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/** a Canvas shows in the Now Playing panel: its edges fade into the dark, so the room is dark round it, whatever the cover's
 *  (or Settings's) brightness */
let canvasDark = $state(false);
let dim: ((on: boolean) => void) | null = null;
export function holdDark(on: boolean): void {
  if (untrack(() => canvasDark) === on) return;
  if (dim) dim(on);
  else canvasDark = on;
}

export function startRoom(spotify: SpotifyAdapter, opts: RoomOptions = {}): () => void {
  const root = document.documentElement;
  const read = opts.colours ?? coverNow;
  const hour = opts.hour ?? hourNow;
  const set = (k: string, v: string) => root.style.setProperty(k, v);

  // the clock
  const day = () => {
    const { phase, bg, glow, gx, gy } = lightAt(hour());
    set('--nib-bg', bg);
    set('--nib-glow', glow);
    set('--nib-gx', gx);
    set('--nib-gy', gy);
    root.dataset.light = phase;
  };
  const shown = () => {
    if (document.visibilityState !== 'visible') return;
    day();
    look();
  };
  day();
  const noted = new MutationObserver(notePaint);
  noted.observe(root, { attributes: true });
  notePaint();
  const timer = every(day, EVERY_MS);
  document.addEventListener('visibilitychange', shown);
  window.addEventListener('focus', day);

  // the record
  // Spotify's songchange can fire before its player data has the new song, so the cover is read again on a light
  // tick too, as the sidebar's player is: the room never stays a song behind
  let cover = $state<string | null>(spotify.nowPlaying().track?.coverUrl ?? null);
  let song = $state<string | null>(spotify.nowPlaying().track?.uri ?? null);
  const look = () => {
    const track = spotify.nowPlaying().track;
    cover = track?.coverUrl ?? null;
    song = track?.uri ?? null;
  };
  const offSong = spotify.onSongChange(look);
  // (behind the window, over its still picture: lib/dance.ts)
  let searching = $state(spotify.location().startsWith('/search'));
  const offPage = spotify.onNavigate((to) => (searching = to.startsWith('/search')));
  const offPlay = spotify.onPlayPause((now) => danceTo(!now.paused));
  const floor = document.createElement('div');
  floor.className = 'nib-dance';
  const offDance = dance(floor);
  const lay = () => {
    if (!floor.isConnected) document.querySelector('.Root__top-container')?.appendChild(floor);
  };
  lay();
  // (hidden, the event is enough: looked at again as the window is shown)
  const ticker = every(() => {
    look();
    lay();
  }, TICK_MS);

  const paint = timed('room colours', (g: Ground | null) => {
    // (nibify's own room, with no cover's colours, is dark)
    if (!g) {
      for (const [, k] of TOKENS) root.style.removeProperty(k);
      delete root.dataset.ground;
      return;
    }
    for (const [name, k] of TOKENS) set(k, g[name]);
    root.dataset.ground = g.scheme;
  });

  const skin = document.createElement('style');
  skin.className = 'nibify-made';
  const stopEffects = $effect.root(() => {
    const choice = $derived(canvasDark ? { ...roomSettings, scheme: 'dark' as const } : roomSettings);
    const inkOf = (tone: CoverTone | null, how = choice) => (roomFor(chosenTone(tone, how), how.scheme, how) ?? PLAIN).ink;
    dim = (on) => {
      const change = () => (canvasDark = on);
      const [before, after] = untrack(() => [inkOf(look?.tone ?? null), inkOf(look?.tone ?? null, on ? { ...roomSettings, scheme: 'dark' } : roomSettings)]);
      if (before === after) change();
      else across(change, true);
    };
    const turns = (to: CoverTone | null) => untrack(() => apart(rgbOf(inkOf(look?.tone ?? null)), rgbOf(inkOf(to))) > SEEN);
    let look = $state.raw<Look | null>(null);
    /** a cover has been read since the start */
    let begun = false;
    // the cover's colours; the room keeps the last record's until the new one's are read, then fades across
    $effect(() => {
      const url = cover;
      void blurHere();
      if (!url) {
        // (no song, or one with no cover: once it's clear this isn't just the gap between songs)
        const later = setTimeout(() => {
          if (look) across(() => (look = null), turns(null));
        }, HOLD_MS);
        return () => clearTimeout(later);
      }
      let waits: (() => void) | undefined;
      let gone = false;
      const off = lookFor(
        url,
        (l) => {
          // (the DJ talking between two songs, whose picture can't be read: the room stays, it went dark and back each time)
          if (!l && isTalk(spotify.nowPlaying().track)) return;
          // (another song of the same record: nothing to fade)
          let best = l;
          const now = () => (look = best);
          if (l) playingIs(url);
          // (nor where the room goes by no album)
          const shown = untrack(() => roomSettings.coverGlow || roomSettings.background === 'album' || roomSettings.accent === 'album' || stageIn(roomSettings));
          if (shown && (l?.blur ?? null) !== (untrack(() => look)?.blur ?? null)) {
            // (the text in sight is looked for: once what Spotify is changing for the new song has been drawn, or the window is
            // laid out for the looking and again for the rest of it, 200 ms in the owner's Report)
            const text = turns(l?.tone ?? null);
            // (the first one, as Spotify starts: the window is just being built, and to look for its text in the middle of that had
            // it all laid out once more, 87 of 105 ms in the owner's Report. There at once, with nothing to fade from)
            if (text && !begun) now();
            else if (text && untrack(() => look) && !document.hidden) waits = onceDrawn(() => across(now, true));
            else across(now, text);
          } else now();
          begun = true;
          seen = { cover: true, read: !!l, tone: !!l?.tone, blur: l?.blur ? l.blur.length : null };
          // (the clearer cover, where that was slow: over the blurred one, in the same colours)
          void l?.rest?.then((all) => all && !gone && ((best = all), across(now, false)));
        },
        read,
      );
      return () => ((gone = true), off(), waits?.());
    });
    const tone = $derived(chosenTone(look?.tone ?? null, choice));
    const aura = $derived(lightOf(look, roomSettings));
    /** the ready-made look the room is in, its dark version while a Canvas has it dark; and its scene, where it has one */
    const theme = $derived(sideOf(roomSettings.look, choice.scheme));
    const scene = $derived(stageIn(roomSettings));
    const how = $derived(roomFor(tone, choice.scheme, choice)?.scheme ?? 'dark');
    const version = $derived<Version | null>(scene && `${scene} ${how}`);
    const made = $derived(madeOf(roomSettings));
    const dress = $derived(partsMade(roomSettings));
    $effect(() => {
      toneNow = tone;
      const g = roomFor(tone, choice.scheme, choice);
      paint(g);
      // the cover showing through the room: its quiet text still reads there (ground.ts overCover)
      schemeNow = how;
      const back = backIn(roomSettings, look, how);
      const shows = scene ? THEMES[scene][how].shows! : back.blur ? back.shows : null;
      const moving = liveNow();
      const glass = glassIn(roomSettings);
      const dark = g?.scheme !== 'light';
      const blend = made?.behind === 'blend';
      const over = shows ? overCover(g ?? PLAIN, glass ? shows.map((c) => glassTone(c, (g ?? PLAIN).ground, dark)) : shows, glass ? GLASS_VEIL.pane[dark ? 'dark' : 'light'] : scene ? SCENE_VEIL.room : blend ? BLEND_VEIL.room : veilNow().room * (moving ? DANCE_VEIL : 1)) : null;
      if (glass) set('--nib-pane-veil', percent(over?.veil ?? GLASS_VEIL.pane.light));
      else root.style.removeProperty('--nib-pane-veil');
      // (a scene the card paints has no glass's tone over it (nibify.css --nib-tone): as much of the room instead)
      const veil = dimmed(!over ? 0 : glass ? (scene ? 0.44 : GLASS_VEIL.room) : over.veil, roomSettings);
      if (over) {
        set('--nib-muted', over.muted);
        // (the still one under them more than it was, so they stand out from it)
        set('--nib-veil', percent(dimmed(glass ? GLASS_VEIL.room : moving && !scene && !blend ? Math.max(over.veil, veilNow().room + 0.12) : over.veil, roomSettings)));
        if (moving && !glass) set('--nib-dance-veil', percent(veil));
        else root.style.removeProperty('--nib-dance-veil');
      } else root.style.removeProperty('--nib-veil');
      // (the same, moving: as much of the room's colour over it as its text needs)
      if (scene) return danceOf(moving && over && scenes[version!] ? { theme: scene, light: !dark, aura, picture: '', room: (g ?? PLAIN).ground, veil, flow: 0 } : null);
      danceOf(moving && over && back.blur ? { picture: back.blur, room: (g ?? PLAIN).ground, veil, flow: blend ? 1 : FLOW[blurNow()], glass: glass && (dark ? 'dark' : 'light') } : null);
      // nibify's own room with an accent of your choosing: only the accent changes
      const own = !root.dataset.ground && accentOnNibify(roomSettings);
      if (own) {
        set('--nib-brass', own.accent);
        set('--nib-on-brass', own.onAccent);
      }
    });
    // the records that are open, as Settings changes the look
    let first = true;
    $effect(() => {
      void [pageKey(''), roomSettings.openedOwn];
      if (first) first = false;
      else redress();
    });
    // Liquid Glass: the window's parts on panes of it
    $effect(() => {
      if (glassIn(roomSettings)) return untrack(() => layGlass());
    });
    // a painted theme, or one of your own: the style sheet put together for it (skin.ts), and the fonts it asks for (lettering.ts, by the name here)
    $effect(() => {
      if (!dress) {
        skin.remove();
        delete root.dataset.nibMade;
        return;
      }
      const css = filed(skinOf($state.snapshot(dress) as Design));
      if (skin.textContent !== css) skin.textContent = css;
      if (!skin.isConnected) document.head.append(skin);
      root.dataset.nibMade = `${dress.parts.letters} ${dress.parts.covers} ${dress.font}`;
    });
    // what a theme is made of: paper, wood, metal
    $effect(() => {
      let gone = false;
      const lay = (texture: string) => {
        if (gone) return;
        if (texture === 'none') root.style.removeProperty('--nib-texture');
        else set('--nib-texture', texture);
      };
      lay('none');
      const of = dress ? textureIn(dress) : scene && MATERIAL[scene];
      if (of) void textureOf(of).then(lay);
      return () => void (gone = true);
    });
    // Spotify's own panels (its right panel, beside the bottom bar) are made for dark, with white text and dark
    // pictures: they get the record's room held dark, whatever Settings says (the clock's dark room otherwise)
    $effect(() => {
      const dark = tone ? darkOf(look?.tone ?? null, tone) : null;
      if (dark) {
        set('--nib-dark-room', dark.ground);
        set('--nib-dark-panel', dark.surface);
      } else for (const k of DARK) root.style.removeProperty(k);
    });
    $effect(() => set('--nib-amb', glowFor({ playing: !!look, palette: look?.palette ?? null }).amb));
    $effect(() => {
      for (const [k, which] of [['--nib-aura', 'one'], ['--nib-aura-two', 'two']] as const) {
        const c = theme || made ? auraColour(aura, how, which) : null;
        if (c) set(k, c);
        else root.style.removeProperty(k);
      }
    });
    // a theme's scene in the album's light: painted once for each album, and faded over to (the live one turns by itself)
    $effect(() => {
      const to = aura;
      const of = version;
      if (!scene || !of || !scenes[of]) return void (lit = null);
      // (painted ahead: with the colours, in the fade they're in)
      const there = to && sceneReady(scene, how, ...litSize(scene), to);
      if (there) return void (lit = { of, url: there });
      let gone = false;
      const over = (now: typeof lit) => {
        const was = untrack(() => lit);
        if (was?.url === now?.url) return;
        if (untrack(() => liveNow())) lit = now;
        else across(() => (lit = now), false);
      };
      if (!to) over(null);
      else void paintScene(scene, how, to).then((url) => gone || over(url ? { of, url } : null));
      return () => void (gone = true);
    });
    // the cover itself, blurred and faint, behind the whole room (nibify.css --nib-paint), as in full screen
    $effect(() => {
      const blur = backIn(roomSettings, look, how).blur;
      // (skins.css goes by these)
      if ((theme && !dress) || roomSettings.look === 'spotify') root.dataset.nibScene = roomSettings.look;
      else delete root.dataset.nibScene;
      if (theme && !scene) root.dataset.nibPlain = '';
      else delete root.dataset.nibPlain;
      if (scene) {
        const now = how;
        untrack(() => void paintScene(scene, now));
        set('--nib-cover', lit?.of === version ? `url("${lit.url}")` : backdropOf(scene, how));
      } else {
        if (blur) set('--nib-cover', `url("${blur}")`);
        else root.style.removeProperty('--nib-cover');
      }
      // (faint: a glow over the room, as it first was; nibify.css veils it more)
      root.dataset.nibCover = made?.behind === 'blend' ? 'full' : roomSettings.coverStrength;
      root.dataset.nibLook = glassIn(roomSettings) ? 'glass' : roomSettings.look;
      // (the search page's pills stand on a still copy of the room: it stands still there)
      if ((scene || blur) && liveNow()) root.dataset.nibDance = searching ? 'search' : 'on';
      else delete root.dataset.nibDance;
    });
    $effect(() => {
      void liveNow();
      danceTo(!spotify.nowPlaying().paused);
    });
    $effect(() => danceBy(roomSettings.liveStrength));
    // as fast as the song is: asked for once it has stayed a moment, kept for as long as Spotify runs
    $effect(() => {
      const uri = song;
      if (!liveNow() || !uri || !canMove(roomSettings)) return;
      const known = tempos.get(uri);
      if (known !== undefined) return danceAt(known);
      let gone = false;
      const soon = setTimeout(() => {
        spotify.tempo(uri).then(
          (bpm) => {
            if (tempos.size > 400) tempos.clear();
            tempos.set(uri, bpm);
            if (!gone) danceAt(bpm);
          },
          // (Spotify couldn't be asked: a steady one, and asked again the next time it plays)
          () => gone || danceAt(null),
        );
      }, 600);
      return () => {
        gone = true;
        clearTimeout(soon);
      };
    });
  });

  return () => {
    dim = null;
    stopEffects();
    offSong();
    offPage();
    offPlay();
    offDance();
    floor.remove();
    delete root.dataset.nibDance;
    noted.disconnect();
    clearTimeout(looking);
    ticker();
    timer();
    document.removeEventListener('visibilitychange', shown);
    window.removeEventListener('focus', day);
    paint(null);
    for (const k of [...CLOCK, ...DARK, '--nib-amb', '--nib-aura', '--nib-aura-two', '--nib-cover', '--nib-texture', '--nib-veil', '--nib-dance-veil', '--nib-muted']) root.style.removeProperty(k);
    delete root.dataset.light;
    delete root.dataset.nibCover;
    root.style.removeProperty('--nib-pane-veil');
    delete root.dataset.nibLook;
    delete root.dataset.nibScene;
    delete root.dataset.nibPlain;
    delete root.dataset.nibMade;
    skin.remove();
    danceOf(null);
  };
}
