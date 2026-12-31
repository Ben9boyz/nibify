// The room's ready-made looks that go by no album (Settings → Themes, and the first-start setup): each a ground, an accent and
// what is painted behind it, in place of the playing cover's blur, in a dark version and a light one. The room itself is
// worked out from the ground and the accent as from any cover's (ground.ts), so its text always reads.
import type { RoomScheme } from './settings.svelte';

/** those that are a picture of something (lib/scenes.ts), and those with nothing behind them but their colour */
export type Painted = 'midnight' | 'starlight' | 'forest' | 'sunset' | 'jazz' | 'noir' | 'paper' | 'blossom' | 'tide' | 'rain' | 'dune';
export type Plain = 'graphite' | 'ink' | 'mist' | 'sage' | 'sand' | 'rose';
export type Theme = Painted | Plain;

export interface Side {
  ground: string;
  accent: string;
  /** CSS pictures, front to back, until its scene is painted; the last is given its place (center / cover) where it's used,
   *  as a cover's blur is. A plain one has none */
  backdrop?: string;
  /** the lightest and darkest of it, which the room's quiet text has to read on (ground.ts overCover) */
  shows?: readonly [string, string];
}
export interface ThemeLook {
  name: string;
  said: string;
  /** its accent is the playing album's too, not only the light in its scene; its own while nothing plays, or only greys */
  follows?: true;
  /** the one it is when Settings leaves it to the look (Automatic) */
  scheme: 'light' | 'dark';
  dark: Side;
  light: Side;
}

/** light falling from one corner, a deeper one from the other, over a slope from `top` to `foot` */
const lit = (one: string, other: string, top: string, foot: string) =>
  [`radial-gradient(70% 90% at 12% 0%, ${one}, transparent 70%)`, `radial-gradient(80% 90% at 100% 100%, ${other}, transparent 72%)`].map((l) => `${l} center / cover no-repeat, `).join('') +
  `linear-gradient(160deg, ${top}, ${foot})`;

const PAINTED: Record<Painted, ThemeLook> = {
  // (it was called Midnight, and is still kept under that name in Settings)
  midnight: {
    name: 'Aurora',
    said: 'Northern light in the album’s colours',
    scheme: 'dark',
    follows: true,
    dark: { ground: '#0d1112', accent: '#8fdcc2', backdrop: lit('#1d5a48', '#33204a', '#0a0d10', '#101617'), shows: ['#2f7a63', '#030406'] },
    light: { ground: '#e3eae6', accent: '#23705a', backdrop: lit('#c9ebdd', '#e6dcee', '#dde5e1', '#edf0ec'), shows: ['#fbfdfb', '#b9d3c8'] },
  },
  starlight: {
    name: 'Starlight',
    said: 'A clear night, and the song as stars',
    scheme: 'dark',
    dark: { ground: '#08090d', accent: '#dfe2f2', backdrop: lit('#0d0f1a', '#0b1120', '#06070c', '#030408'), shows: ['#2a2d3c', '#020306'] },
    light: { ground: '#f1f0f4', accent: '#4c4a63', backdrop: lit('#f8f7fc', '#dcdaf2', '#f3f1fa', '#e9eaf5'), shows: ['#f6f5fb', '#c5b6da'] },
  },
  forest: {
    name: 'Forest',
    said: 'Walnut shelves, and a tree round the player',
    scheme: 'dark',
    dark: { ground: '#1d4633', accent: '#a9c48f', backdrop: lit('#3d7a55', '#5b5320', '#143524', '#06130c'), shows: ['#58673e', '#06130c'] },
    light: { ground: '#dcebdd', accent: '#4d6b3a', backdrop: lit('#cfe6da', '#a9c9b2', '#e4f0dc', '#8fb59a'), shows: ['#f2f6cf', '#7fa78c'] },
  },
  sunset: {
    name: 'Sunset',
    said: 'Buttons like small suns, over a horizon',
    scheme: 'dark',
    dark: { ground: '#5a2346', accent: '#f2a688', backdrop: lit('#5b2f86', '#c9553f', '#4a1c47', '#1c0a1e'), shows: ['#94391f', '#1c0a1e'] },
    light: { ground: '#fbdcd2', accent: '#c8452f', backdrop: lit('#cfcfee', '#ffd9b8', '#eed0e2', '#f2c0bb'), shows: ['#ffe4bd', '#cca1b5'] },
  },
  jazz: {
    name: 'Jazz Bar',
    said: 'Brass plaques under a low lamp',
    scheme: 'dark',
    dark: { ground: '#2a1712', accent: '#c4b8a5', backdrop: lit('#5a3216', '#47141c', '#1a0c0a', '#120807'), shows: ['#4a3026', '#0d0607'] },
    light: { ground: '#f1e4cf', accent: '#8e2a34', backdrop: lit('#faeccf', '#eed2bd', '#f2e6d2', '#e6d2b8'), shows: ['#fff8e6', '#dcbfa5'] },
  },
  noir: {
    name: 'Noir',
    said: 'Black and white, the song on film',
    scheme: 'dark',
    dark: { ground: '#161616', accent: '#f5f5f5', backdrop: lit('#3a3a3a', '#262626', '#151515', '#030303'), shows: ['#606063', '#030303'] },
    light: { ground: '#e6e6e6', accent: '#111111', backdrop: lit('#f7f7f7', '#d2d2d4', '#e4e4e6', '#cfcfd2'), shows: ['#fbfbff', '#cdcdd2'] },
  },
  paper: {
    name: 'Paper',
    said: 'Cut card, and the song in one pen stroke',
    scheme: 'light',
    dark: { ground: '#1c1e3a', accent: '#f0a878', backdrop: lit('#262848', '#15162c', '#1b1d38', '#0c0d1c'), shows: ['#3a3640', '#101020'] },
    light: { ground: '#eadcc0', accent: '#b9482b', backdrop: lit('#fffaf0', '#e2c79c', '#f3e8d2', '#e6d5b4'), shows: ['#fffaf0', '#d9a883'] },
  },
  blossom: {
    name: 'Blossom',
    said: 'Petals, in the buttons and the song',
    scheme: 'light',
    dark: { ground: '#3a1830', accent: '#f58ab4', backdrop: lit('#2a1026', '#2c1846', '#1d0d20', '#35142a'), shows: ['#54304a', '#160b1d'] },
    light: { ground: '#f5cbd8', accent: '#c1356e', backdrop: lit('#fff2f5', '#dcc3f0', '#fbe0e8', '#f1c3d3'), shows: ['#fff2f5', '#dcc3f0'] },
  },
  tide: {
    name: 'Tide',
    said: 'Sea glass, and the song as a wave',
    scheme: 'dark',
    dark: { ground: '#0b3340', accent: '#7fe0d6', backdrop: lit('#14606b', '#0c3f5c', '#0b3340', '#04141c'), shows: ['#1f6f78', '#031016'] },
    light: { ground: '#d5ebea', accent: '#0f6a74', backdrop: lit('#effaf6', '#b9dfe2', '#dcf0ee', '#bfdfe2'), shows: ['#f4fcfa', '#a9d2d6'] },
  },
  rain: {
    name: 'Night Rain',
    said: 'Neon tubes, and the song as rain',
    scheme: 'dark',
    dark: { ground: '#14121f', accent: '#dfa6c9', backdrop: lit('#3a1a4a', '#143a52', '#14121f', '#08070f'), shows: ['#4b2c58', '#06050c'] },
    light: { ground: '#dfe2e8', accent: '#a81e68', backdrop: lit('#eef0f4', '#d3dbe6', '#e3e6ec', '#ccd2dc'), shows: ['#f6f7fa', '#c0c8d6'] },
  },
  dune: {
    name: 'Dune',
    said: 'Arches, and the song over the dunes',
    scheme: 'light',
    dark: { ground: '#3a2219', accent: '#eda468', backdrop: lit('#5e3423', '#2c1a2c', '#3a2219', '#1a0f10'), shows: ['#6b3f2a', '#140c10'] },
    light: { ground: '#eed3b4', accent: '#a4431f', backdrop: lit('#fbe9d0', '#e4b48f', '#f2dabb', '#e3bd97'), shows: ['#fdf0dc', '#d9a37c'] },
  },
};
const plain = (name: string, said: string, scheme: 'light' | 'dark', dark: [string, string], light: [string, string]): ThemeLook => ({
  name,
  said,
  scheme,
  dark: { ground: dark[0], accent: dark[1] },
  light: { ground: light[0], accent: light[1] },
});
const PLAIN: Record<Plain, ThemeLook> = {
  graphite: plain('Graphite', 'Keycaps, and the song along a ruler', 'dark', ['#1c1c1e', '#d6d6da'], ['#ececee', '#3a3a3f']),
  ink: plain('Ink', 'Square, printed, one solid line', 'dark', ['#000000', '#ffffff'], ['#ffffff', '#000000']),
  mist: plain('Mist', 'Soft puffs with no edges', 'dark', ['#1a2229', '#9cc4da'], ['#e3eaef', '#35667f']),
  sage: plain('Sage', 'Leaves, and the song along a stem', 'light', ['#1b231d', '#a9c9ab'], ['#e2e9de', '#47684b']),
  sand: plain('Sand', 'Pressed clay, warm and pale', 'light', ['#26201a', '#deb591'], ['#f1e9de', '#95543a']),
  rose: plain('Rose', 'Dusty pink satin, stitched', 'light', ['#271c1f', '#e0a5b0'], ['#f4e6e6', '#9c4a5c']),
};
export const THEMES: Record<Theme, ThemeLook> = { ...PAINTED, ...PLAIN };
export const PAINTED_NAMES = Object.keys(PAINTED) as Painted[];
export const PLAIN_NAMES = Object.keys(PLAIN) as Plain[];
export const THEME_NAMES = [...PAINTED_NAMES, ...PLAIN_NAMES] as Theme[];
export const themeOf = (look: string): ThemeLook | null => (Object.hasOwn(THEMES, look) ? THEMES[look as Theme] : null);
export const isPainted = (look: string): look is Painted => Object.hasOwn(PAINTED, look);
/** A theme's version, dark or light as Settings has it; null for a look that is no theme. */
export function sideOf(look: string, scheme: RoomScheme): (Side & { scheme: 'light' | 'dark' }) | null {
  const t = themeOf(look);
  const now = scheme === 'auto' ? t?.scheme : scheme;
  return t && now ? { ...t[now], scheme: now } : null;
}

const OTHERS: Record<string, readonly [string, string]> = {
  album: ['Nibify', 'The room is in the colours of the album playing'],
  glass: ['Liquid Glass', 'The album’s cover behind clear glass'],
  spotify: ['Spotify', 'Spotify’s own black and green'],
};
/** a look's name, and what it is in a few words */
export const aboutLook = (look: string): readonly [string, string] => OTHERS[look] ?? [THEMES[look as Theme]?.name ?? '', THEMES[look as Theme]?.said ?? ''];
