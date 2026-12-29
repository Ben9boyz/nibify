// The room's ready-made looks that go by no album (Settings → Colours, and the first-start setup): each a ground, an accent and
// what is painted behind it, in place of the playing cover's blur, in a dark version and a light one. The room itself is
// worked out from the ground and the accent as from any cover's (ground.ts), so its text always reads.
import type { RoomScheme } from './settings.svelte';

/** those that are a picture of something (lib/scenes.ts), and those with nothing behind them but their colour */
export type Painted = 'midnight' | 'starlight' | 'forest' | 'sunset' | 'jazz' | 'noir' | 'paper' | 'blossom';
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
  midnight: {
    name: 'Midnight',
    said: 'Northern lights over a lake',
    scheme: 'dark',
    dark: { ground: '#1b2c5e', accent: '#82a9ff', backdrop: lit('#3f62b8', '#3a2f7c', '#16244e', '#080d1f'), shows: ['#5063a7', '#080d1f'] },
    light: { ground: '#d3e0f4', accent: '#3a5fc4', backdrop: lit('#c5d6f2', '#f3e8ea', '#d6e0f2', '#a9bcdd'), shows: ['#fff7f1', '#8fa8d2'] },
  },
  starlight: {
    name: 'Starlight',
    said: 'A sky full of stars',
    scheme: 'dark',
    dark: { ground: '#14152c', accent: '#b9c2ff', backdrop: lit('#1d1a38', '#15203e', '#0c0d1d', '#05050d'), shows: ['#414365', '#05050d'] },
    light: { ground: '#eceaf6', accent: '#5a55b8', backdrop: lit('#f8f7fc', '#dcdaf2', '#f3f1fa', '#e9eaf5'), shows: ['#f6f5fb', '#c5b6da'] },
  },
  forest: {
    name: 'Forest',
    said: 'Pines in the mist, oak and amber',
    scheme: 'dark',
    dark: { ground: '#1d4633', accent: '#eab04a', backdrop: lit('#3d7a55', '#5b5320', '#143524', '#06130c'), shows: ['#58673e', '#06130c'] },
    light: { ground: '#dcebdd', accent: '#9a6216', backdrop: lit('#cfe6da', '#a9c9b2', '#e4f0dc', '#8fb59a'), shows: ['#f2f6cf', '#7fa78c'] },
  },
  sunset: {
    name: 'Sunset',
    said: 'The sun going into the sea',
    scheme: 'dark',
    dark: { ground: '#5a2346', accent: '#ff8a5c', backdrop: lit('#5b2f86', '#c9553f', '#4a1c47', '#1c0a1e'), shows: ['#94391f', '#1c0a1e'] },
    light: { ground: '#fbdcd2', accent: '#c8452f', backdrop: lit('#cfcfee', '#ffd9b8', '#eed0e2', '#f2c0bb'), shows: ['#ffe4bd', '#cca1b5'] },
  },
  jazz: {
    name: 'Jazz Bar',
    said: 'Dark lacquer, brass, low light',
    scheme: 'dark',
    dark: { ground: '#2a1712', accent: '#e0a955', backdrop: lit('#5a3216', '#47141c', '#1a0c0a', '#120807'), shows: ['#7a4a22', '#0d0607'] },
    light: { ground: '#f1e4cf', accent: '#8e2a34', backdrop: lit('#faeccf', '#eed2bd', '#f2e6d2', '#e6d2b8'), shows: ['#fff8e6', '#dcbfa5'] },
  },
  noir: {
    name: 'Noir',
    said: 'Black and white, light through blinds',
    scheme: 'dark',
    dark: { ground: '#161616', accent: '#f5f5f5', backdrop: lit('#3a3a3a', '#262626', '#151515', '#030303'), shows: ['#606063', '#030303'] },
    light: { ground: '#e6e6e6', accent: '#111111', backdrop: lit('#f7f7f7', '#d2d2d4', '#e4e4e6', '#cfcfd2'), shows: ['#fbfbff', '#cdcdd2'] },
  },
  paper: {
    name: 'Paper',
    said: 'Hills and a sun, cut from paper',
    scheme: 'light',
    dark: { ground: '#1c1e3a', accent: '#f0a878', backdrop: lit('#262848', '#15162c', '#1b1d38', '#0c0d1c'), shows: ['#666059', '#090910'] },
    light: { ground: '#eadcc0', accent: '#b9482b', backdrop: lit('#fffaf0', '#e2c79c', '#f3e8d2', '#e6d5b4'), shows: ['#fffaf0', '#d9a883'] },
  },
  blossom: {
    name: 'Blossom',
    said: 'Cherry flowers and falling petals',
    scheme: 'light',
    dark: { ground: '#3a1830', accent: '#f58ab4', backdrop: lit('#2a1026', '#2c1846', '#1d0d20', '#35142a'), shows: ['#54304a', '#160b1d'] },
    light: { ground: '#f5cbd8', accent: '#c1356e', backdrop: lit('#fff2f5', '#dcc3f0', '#fbe0e8', '#f1c3d3'), shows: ['#fff2f5', '#dcc3f0'] },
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
  graphite: plain('Graphite', 'Soft greys, nothing else', 'dark', ['#1c1c1e', '#d6d6da'], ['#ececee', '#3a3a3f']),
  ink: plain('Ink', 'Black on white, or white on black', 'dark', ['#000000', '#ffffff'], ['#ffffff', '#000000']),
  mist: plain('Mist', 'Cool blue-grey', 'dark', ['#1a2229', '#9cc4da'], ['#e3eaef', '#35667f']),
  sage: plain('Sage', 'Quiet green', 'light', ['#1b231d', '#a9c9ab'], ['#e2e9de', '#47684b']),
  sand: plain('Sand', 'Warm and pale, a touch of clay', 'light', ['#26201a', '#deb591'], ['#f1e9de', '#95543a']),
  rose: plain('Rose', 'Dusty pink', 'light', ['#271c1f', '#e0a5b0'], ['#f4e6e6', '#9c4a5c']),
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
