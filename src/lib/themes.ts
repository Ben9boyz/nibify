// The room's ready-made looks that go by no album (Settings → Colours, and the first-start setup): each a ground, an accent and
// what is painted behind it, in place of the playing cover's blur. The room itself is worked out from the ground and the
// accent as from any cover's (ground.ts), so its text always reads.

export type Theme = 'midnight' | 'forest' | 'sunset' | 'noir' | 'paper' | 'blossom';

export interface ThemeLook {
  name: string;
  said: string;
  ground: string;
  accent: string;
  scheme: 'light' | 'dark';
  /** CSS pictures, front to back; the last is given its place (center / cover) where it's used, as a cover's blur is */
  backdrop: string;
  /** the lightest and darkest of it, which the room's quiet text has to read on (ground.ts overCover) */
  shows: readonly [string, string];
}

/** light falling from one corner, a deeper one from the other, over a slope from `top` to `foot` */
const lit = (one: string, other: string, top: string, foot: string) =>
  [`radial-gradient(70% 90% at 12% 0%, ${one}, transparent 70%)`, `radial-gradient(80% 90% at 100% 100%, ${other}, transparent 72%)`].map((l) => `${l} center / cover no-repeat, `).join('') +
  `linear-gradient(160deg, ${top}, ${foot})`;

export const THEMES: Record<Theme, ThemeLook> = {
  midnight: { name: 'Midnight', said: 'Northern lights over a lake', ground: '#1b2c5e', accent: '#82a9ff', scheme: 'dark', backdrop: lit('#3f62b8', '#3a2f7c', '#16244e', '#080d1f'), shows: ['#5063a7', '#080d1f'] },
  forest: { name: 'Forest', said: 'Pines in the mist, oak and amber', ground: '#1d4633', accent: '#eab04a', scheme: 'dark', backdrop: lit('#3d7a55', '#5b5320', '#143524', '#06130c'), shows: ['#58673e', '#06130c'] },
  sunset: { name: 'Sunset', said: 'The sun going into the sea', ground: '#5a2346', accent: '#ff8a5c', scheme: 'dark', backdrop: lit('#5b2f86', '#c9553f', '#4a1c47', '#1c0a1e'), shows: ['#94391f', '#1c0a1e'] },
  noir: { name: 'Noir', said: 'Black and white, light through blinds', ground: '#161616', accent: '#f5f5f5', scheme: 'dark', backdrop: lit('#3a3a3a', '#262626', '#151515', '#030303'), shows: ['#606063', '#030303'] },
  paper: { name: 'Paper', said: 'Hills and a sun, cut from paper', ground: '#eadcc0', accent: '#b9482b', scheme: 'light', backdrop: lit('#fffaf0', '#e2c79c', '#f3e8d2', '#e6d5b4'), shows: ['#fffaf0', '#d9a883'] },
  blossom: { name: 'Blossom', said: 'Cherry flowers and falling petals', ground: '#f5cbd8', accent: '#c1356e', scheme: 'light', backdrop: lit('#fff2f5', '#dcc3f0', '#fbe0e8', '#f1c3d3'), shows: ['#fff2f5', '#dcc3f0'] },
};
export const THEME_NAMES = Object.keys(THEMES) as Theme[];
export const themeOf = (look: string): ThemeLook | null => (Object.hasOwn(THEMES, look) ? THEMES[look as Theme] : null);
