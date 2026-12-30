// A theme of your own (Settings → Colours → Your themes): each part of it taken from one of the ready-made ones, or set by hand.
// What it's made of is only noted here, as plain values that can be kept, copied and pasted; skin.ts makes the style sheet of it,
// room.svelte.ts its colours and what's behind. Every ready-made theme is one of these too (`madeAs`), to begin from.
import type { Blur } from './grade';
import type { Material } from './textures';
import { isPainted, PAINTED_NAMES, themeOf, THEME_NAMES, type Painted, type Theme } from './themes';

/** whose a part is: nibify's own, Spotify's, Liquid Glass's, or a theme's */
export type From = 'nibify' | 'spotify' | 'glass' | Theme;
export const PARTS = ['letters', 'panels', 'buttons', 'slab', 'play', 'covers', 'line', 'knob'] as const;
export type Part = (typeof PARTS)[number];
/** the parts that can have a colour of their own, whoever's they are */
export const PAINTED_PARTS = ['panels', 'buttons', 'slab', 'play', 'line', 'knob'] as const satisfies readonly Part[];
export type PaintedPart = (typeof PAINTED_PARTS)[number];
/** whose colours: a ready-made one's; null: the background and the accent as they're picked (settings) */
export type Colours = Theme | 'spotify' | null;
/** what's behind: the album's cover blurred, colours of your own run into each other, a theme's scene, Spotify's black, or nothing */
export type Behind = 'cover' | 'blend' | 'plain' | 'spotify' | Painted;
export const TEXTURES = ['paper', 'linen', 'suede', 'wood', 'metal', 'stars'] as const satisfies readonly Material[];

/** what's set by a number: its least, its most, and what it is until it's touched (null in a design: as its part has it) */
export const DIALS = {
  panelRound: [0, 44, 16],
  panelSolid: [0, 100, 50],
  panelLine: [0, 100, 20],
  buttonRound: [0, 100, 100],
  slabRound: [0, 100, 100],
  playRound: [0, 100, 100],
  playGlow: [0, 100, 40],
  coverRound: [0, 60, 6],
  coverShadow: [0, 100, 50],
  coverTilt: [0, 200, 100],
  coverHalo: [0, 100, 60],
  titleSize: [20, 48, 28],
  titleSpace: [-6, 24, 0],
  titleWeight: [300, 900, 500],
  lineHigh: [2, 12, 4],
  volumeHigh: [2, 14, 6],
  knobSize: [50, 160, 100],
} as const satisfies Record<string, readonly [number, number, number]>;
export type Dial = keyof typeof DIALS;
export const DIAL_NAMES = Object.keys(DIALS) as Dial[];

export interface Design {
  colours: Colours;
  /** …with the accent that's picked, not theirs */
  accentToo: boolean;
  behind: Behind;
  /** the colours run into each other, where that's what is behind */
  blend: string[];
  /** how much of the playing album's colours a scene has, 0–100 */
  tint: number;
  /** the room's own colour over what's behind, 0–100: more than its text needs */
  dim: number;
  parts: Record<Part, From>;
  /** a material on the panels: null as they have it */
  texture: Material | 'none' | null;
  /** a font of this computer for the headings, instead of a theme's; '' none */
  font: string;
  capitals: boolean;
  /** covers in black and white until they're under the hand or play: null as theirs are */
  grey: boolean | null;
  dials: Record<Dial, number | null>;
  /** a part's own colour: null as it has it */
  paints: Record<PaintedPart, string | null>;
}
export const BLEND = ['#5b2f86', '#c9553f', '#143a52', '#e0a955'];
export const all = (from: From) => Object.fromEntries(PARTS.map((p) => [p, from])) as Record<Part, From>;
export const PLAINEST: Design = {
  colours: null,
  accentToo: false,
  behind: 'cover',
  blend: BLEND,
  tint: 100,
  dim: 0,
  parts: all('nibify'),
  texture: null,
  font: '',
  capitals: false,
  grey: null,
  dials: Object.fromEntries(DIAL_NAMES.map((d) => [d, null])) as Design['dials'],
  paints: Object.fromEntries(PAINTED_PARTS.map((p) => [p, null])) as Design['paints'],
};
export const freshDesign = (): Design => structuredClone(PLAINEST);

/** a font's name, and nothing else: it's written into a style sheet */
export const fontName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 60).trimStart() : '');
const HEX = /^#[0-9a-f]{6}$/i;
export const hexOr = (v: unknown, fallback: string): string => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);
const within = (v: unknown, low: number, high: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : null);
const FROMS: readonly string[] = ['nibify', 'spotify', 'glass', ...THEME_NAMES];
const BEHINDS: readonly string[] = ['cover', 'blend', 'plain', 'spotify', ...PAINTED_NAMES];

/** Whatever was saved or pasted, as a design: what's missing or not known is nibify's own. */
export function cleanDesign(saved: unknown): Design {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof Design, unknown>>;
  const d = freshDesign();
  const parts = (s.parts ?? {}) as Record<string, unknown>;
  const dials = (s.dials ?? {}) as Record<string, unknown>;
  const paints = (s.paints ?? {}) as Record<string, unknown>;
  return {
    colours: s.colours === 'spotify' || (typeof s.colours === 'string' && themeOf(s.colours)) ? (s.colours as Colours) : null,
    accentToo: s.accentToo === true,
    behind: BEHINDS.includes(s.behind as string) ? (s.behind as Behind) : d.behind,
    blend: BLEND.map((c, i) => hexOr((s.blend as unknown[] | undefined)?.[i], c)),
    tint: within(s.tint, 0, 100) ?? d.tint,
    dim: within(s.dim, 0, 100) ?? d.dim,
    parts: Object.fromEntries(PARTS.map((p) => [p, FROMS.includes(parts[p] as string) ? parts[p] : 'nibify'])) as Design['parts'],
    texture: s.texture === 'none' || TEXTURES.includes(s.texture as never) ? (s.texture as Design['texture']) : null,
    font: fontName(s.font),
    capitals: s.capitals === true,
    grey: typeof s.grey === 'boolean' ? s.grey : null,
    dials: Object.fromEntries(DIAL_NAMES.map((k) => [k, within(dials[k], DIALS[k][0], DIALS[k][1])])) as Design['dials'],
    paints: Object.fromEntries(PAINTED_PARTS.map((p) => [p, hexOr(paints[p], '') || null])) as Design['paints'],
  };
}

/** One of your themes, as it's kept: the design, and the settings Custom always had */
export interface OwnTheme {
  id: string;
  name: string;
  design: Design;
  background: 'album' | 'nibify' | 'spotify' | 'custom';
  backgroundColour: string;
  accent: 'album' | 'spotify' | 'custom';
  accentColour: string;
  coverGlow: boolean;
  coverStrength: 'full' | 'faint';
  coverBlur: Blur;
}
export type OwnParts = Omit<OwnTheme, 'id' | 'name'>;
export const nameOf = (v: unknown): string => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : 'My theme');
const oneOf = <T extends string>(v: unknown, of: readonly T[]): T => of.find((o) => o === v) ?? of[0]!;
export function cleanOwn(saved: unknown): OwnTheme | null {
  if (!saved || typeof saved !== 'object') return null;
  const s = saved as Partial<OwnTheme>;
  const design = cleanDesign(s.design);
  return {
    id: typeof s.id === 'string' && /^[\w-]{1,40}$/.test(s.id) ? s.id : newId(),
    name: nameOf(s.name),
    design,
    background: oneOf(s.background, ['album', 'nibify', 'spotify', 'custom']),
    backgroundColour: hexOr(s.backgroundColour, '#2a3550'),
    accent: oneOf(s.accent, ['album', 'spotify', 'custom']),
    accentColour: hexOr(s.accentColour, '#d6a84e'),
    coverGlow: s.coverGlow !== false,
    coverStrength: oneOf(s.coverStrength, ['full', 'faint']),
    coverBlur: oneOf(s.coverBlur, ['deep', 'light', 'clear']),
  };
}
let made = 0;
export const newId = (): string => `own-${Date.now().toString(36)}-${(made++).toString(36)}`;

/** The painted themes as they're made: the owner's own "My COOLIO" is what all of them go by. Clear dark panes, plain lettering,
 *  buttons and lines, and nothing that glows; and on that one or two quiet things of the theme's own. The rest of what a theme
 *  has in skins.css is there to build with. */
interface Recipe {
  parts?: Partial<Record<Part, From>>;
  dials?: Partial<Record<Dial, number>>;
  texture?: Design['texture'];
  grey?: boolean;
}
const QUIET: Record<Part, From> = { ...all('spotify'), panels: 'starlight' };
const RECIPES: Record<Exclude<Painted, 'midnight'>, Recipe> = {
  starlight: { parts: { letters: 'starlight', covers: 'starlight', line: 'starlight' }, texture: 'stars' },
  forest: { parts: { panels: 'forest', slab: 'forest', covers: 'forest' } },
  sunset: { parts: { line: 'sunset' }, dials: { panelRound: 24, coverRound: 12 }, texture: 'suede' },
  jazz: { parts: { letters: 'midnight' }, dials: { panelRound: 6 }, texture: 'suede' },
  noir: { parts: { letters: 'noir' }, dials: { panelRound: 6 }, texture: 'none', grey: true },
  paper: { parts: { letters: 'nibify' }, dials: { panelRound: 8, coverRound: 2 }, texture: 'paper' },
  blossom: { dials: { panelRound: 30, coverRound: 20 }, texture: 'linen' },
  tide: { parts: { line: 'tide' }, dials: { panelRound: 22, coverRound: 10 }, texture: 'none' },
  rain: { parts: { letters: 'rain' }, dials: { panelRound: 12 }, texture: 'none' },
  dune: { parts: { letters: 'dune', covers: 'dune' }, dials: { panelRound: 26 }, texture: 'paper' },
};
const kept = new Map<string, Design>();
/** What a painted theme is made of; null for any other look, and for Aurora, which is all its own (the owner's: it was right). */
export function themeMade(look: string): Design | null {
  if (!isPainted(look) || look === 'midnight') return null;
  let d = kept.get(look);
  if (!d) {
    const { parts, dials, texture, grey } = RECIPES[look];
    d = freshDesign();
    Object.assign(d.parts, QUIET, parts);
    Object.assign(d.dials, dials);
    Object.assign(d, { behind: look, texture: texture ?? null, grey: grey ?? null, colours: look });
    kept.set(look, d);
  }
  return d;
}

/** How a ready-made look is made, as a theme of your own to begin from. */
export function madeAs(look: string): OwnParts {
  const design = freshDesign();
  const own: OwnParts = { design, background: 'album', backgroundColour: '#2a3550', accent: 'album', accentColour: '#d6a84e', coverGlow: true, coverStrength: 'full', coverBlur: 'deep' };
  const theme = themeOf(look);
  if (look === 'glass') {
    Object.assign(design.parts, { panels: 'glass', knob: 'glass' });
    own.coverBlur = 'clear';
  } else if (look === 'spotify' || theme) {
    design.colours = look as Colours;
    design.parts = all(look as From);
    design.behind = look === 'spotify' ? 'spotify' : isPainted(look) ? look : 'plain';
    const recipe = themeMade(look);
    if (recipe) Object.assign(design, structuredClone(recipe));
    own.coverGlow = false;
    if (theme) Object.assign(own, { background: 'custom', backgroundColour: theme[theme.scheme].ground, accent: 'custom', accentColour: theme[theme.scheme].accent });
    else Object.assign(own, { background: 'spotify', accent: 'spotify' });
  }
  return own;
}

/** A theme as a line of text, to send to someone or keep; and one read back (null: it isn't one). */
const MARK = 'nibify-theme:';
export const toCode = (own: OwnTheme): string => {
  const { id: _, ...rest } = own;
  return MARK + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(rest))));
};
export function fromCode(text: string): OwnTheme | null {
  const at = text.indexOf(MARK);
  if (at < 0) return null;
  try {
    const bytes = Uint8Array.from(atob(text.slice(at + MARK.length).trim().split(/\s/)[0]!), (c) => c.charCodeAt(0));
    const saved = JSON.parse(new TextDecoder().decode(bytes)) as object;
    return cleanOwn({ ...saved, id: newId() });
  } catch {
    return null;
  }
}

/** Another theme altogether, thrown together: most parts from two or three themes, so that they go together. */
export function thrown(roll: () => number = Math.random): OwnParts {
  const pick = <T>(of: readonly T[]): T => of[Math.floor(roll() * of.length)]!;
  const some = [pick(PAINTED_NAMES), pick(PAINTED_NAMES), pick(['nibify', 'spotify', ...PAINTED_NAMES] as const)];
  const own = madeAs('album');
  const { design } = own;
  for (const p of PARTS) design.parts[p] = pick(some);
  design.colours = roll() < 0.35 ? null : pick([...PAINTED_NAMES, ...THEME_NAMES]);
  design.behind = roll() < 0.2 ? 'cover' : roll() < 0.25 ? 'blend' : pick(some.filter((s): s is Painted => isPainted(s)));
  if (design.behind === 'blend') design.blend = design.blend.map(() => `#${[0, 1, 2].map(() => Math.floor(30 + roll() * 190).toString(16).padStart(2, '0')).join('')}`);
  own.coverGlow = design.behind === 'cover';
  if (roll() < 0.4) design.dials.panelRound = Math.round(roll() * 40);
  if (roll() < 0.4) design.dials.coverRound = Math.round(roll() * 30);
  return own;
}
