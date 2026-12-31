// The style sheet of a theme of your own (design.ts), put together from the ready-made ones' (theme/skins.css): each theme says
// there what its parts are, in tokens (--sk-…) and a few rules of its own. A part taken from a theme takes its tokens and those
// rules with it, for light and dark; a part that stays nibify's takes none, and is as nibify.css has it. So whatever a theme
// becomes there, a theme built from it does too.
import skins from '../theme/skins.css?raw';
import { commas, spread } from '../../scripts/spreadRule.mjs';
import { composite, contrast } from './ground';
import { DIALS, type Design, type Dial, type From, type Part, PARTS, type PaintedPart } from './design';
import { MATERIAL } from './textures';
import { isPainted, THEME_NAMES, PLAIN_NAMES } from './themes';

type Decls = [name: string, value: string][];
interface Rule {
  selector: string;
  decls: Decls;
}
/** The rules of a plain sheet (no @-rules in it). */
export function rulesOf(css: string): Rule[] {
  const bare = css.replace(/\/\*[^]*?\*\//g, '');
  return [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, s, body]) => ({ selector: s!.trim().replace(/\s+/g, ' '), decls: split(body!, ';').flatMap((d): Decls => (/^\s*([\w-]+)\s*:([^]*)$/.exec(d) ? [[RegExp.$1, RegExp.$2.trim()]] : [])) }));
}
/** cut at a mark, but not in brackets or quotes */
export function split(text: string, at: string): string[] {
  const out: string[] = [];
  let [deep, quote, from] = [0, '', 0];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') deep++;
    else if (c === ')') deep--;
    else if (c === at && !deep) out.push(text.slice(from, (from = i + 1) - 1));
  }
  out.push(text.slice(from));
  return out.map((s) => s.trim()).filter(Boolean);
}

/** which part a token is of; none: a colour or a thing one theme is made of (its walnut, its neon), there for whatever's made of it */
const TOKENS: Record<Part, readonly string[]> = {
  letters: ['--nib-display', '--sk-slant', '--sk-title', '--sk-track', '--sk-weight', '--sk-aside', '--sk-bar-name'],
  panels: ['--sk-panel', '--sk-panel-r', '--sk-panel-c', '--sk-panel-edge', '--nib-shadow'],
  buttons: ['--sk-btn', '--sk-btn-on', '--sk-pick', '--sk-pick-ink', '--sk-btn-ink', '--sk-btn-edge', '--sk-btn-r', '--sk-btn-c', '--sk-pill-r', '--sk-row', '--sk-row-r', '--sk-nav'],
  slab: ['--sk-slab', '--sk-slab-line', '--sk-slab-edge', '--sk-slab-r', '--sk-slab-c'],
  play: ['--sk-play', '--sk-play-ink', '--sk-play-edge', '--sk-play-r', '--sk-play-c'],
  covers: ['--sk-cover-r', '--sk-frame', '--sk-mat', '--sk-name', '--sk-name-track', '--sk-foot', '--sk-side', '--sk-tilt', '--sk-halo', '--sk-line-r', '--sk-back', '--sk-back-on'],
  line: ['--sk-h', '--sk-h-r', '--sk-fill', '--sk-groove', '--sk-cut', '--sk-cut-h'],
  knob: ['--sk-knob', '--sk-knob-w', '--sk-knob-h', '--sk-knob-r', '--sk-knob-edge', '--sk-knob-cut', '--sk-knob-rest', '--sk-knob-rim', '--sk-vol-h', '--sk-vol-groove', '--sk-vol-dent', '--sk-vol-fill', '--sk-vol-cut', '--sk-vol-cut-h', '--sk-vol-hold'],
};
const PART_OF = new Map(PARTS.flatMap((p) => TOKENS[p].map((t) => [t, p] as const)));
/** what's the room's, not a part's (`behind`) */
const ROOMS = new Set(['--nib-paint', '--nib-amb-k', '--nib-glow-k']);
type Side = 'dark' | 'light';

const ALL = ':root[data-nib-scene]';
const PLAIN = ':root[data-nib-plain]';
const LIGHT = "[data-ground='light']";
const DARK = "[data-ground='dark']";
const RULES = rulesOf(skins);
const isRoot = (s: string) => /^:root(\[[^\]]*\])+$/.test(s);
const homeOf = (from: string) => (from === 'glass' ? ":root[data-nib-look='glass']" : `:root[data-nib-scene='${from}']`);

const known = new Map<string, Map<string, string>>();
/** All a theme says of itself, in its dark version or its light one. */
export function saysOf(from: From, side: Side): Map<string, string> {
  const key = `${from} ${side}`;
  let says = known.get(key);
  if (says) return says;
  says = new Map();
  if (from !== 'nibify') {
    const homes = [ALL, ...((PLAIN_NAMES as string[]).includes(from) ? [PLAIN] : []), homeOf(from)];
    for (const home of homes)
      for (const { selector, decls } of RULES) {
        const of = selector.split(', ').filter((s) => isRoot(s) && s.startsWith(home));
        if (of.some((s) => s === home || s === home + (side === 'light' ? LIGHT : DARK))) for (const [k, v] of decls) if (!ROOMS.has(k)) says.set(k, v.replace(/\s*!important$/, ''));
      }
  }
  known.set(key, says);
  return says;
}
/** a part's token with what it borrows from that theme's other parts written out: those may be another's here */
function whole(value: string, part: Part, says: Map<string, string>): string {
  return value.replace(/var\((--[\w-]+)\)/g, (all, token: string) => {
    const of = PART_OF.get(token);
    const there = says.get(token);
    return of && of !== part && there !== undefined ? whole(there, of, says) : all;
  });
}
/** A part of a theme: its tokens, those it says nothing of too (`initial`: as if none had). */
export function partOf(part: Part, from: From, side: Side): Decls {
  const says = saysOf(from, side);
  return TOKENS[part].map((t) => {
    // (a volume says how it fills only where that's not as the song's line does)
    const own = says.get(t) ?? (t === '--sk-vol-fill' ? says.get('--sk-fill') : undefined);
    return [t, own === undefined ? 'initial' : whole(own, part, says)];
  });
}
/** what themes are made of, for the parts that name it */
const stuffOf = (from: From, side: Side): Decls => [...saysOf(from, side)].filter(([k]) => !PART_OF.has(k));

/** the ones a part can be taken from, each different: a plain theme's buttons are another's, most often */
const offered = new Map<Part, From[]>();
const NAMES: From[] = ['nibify', 'glass', 'spotify', ...THEME_NAMES];
/** (its small glass, on buttons, comes with its panels) */
const GLASSY: readonly Part[] = ['panels', 'knob'];
export function offers(part: Part): From[] {
  let of = offered.get(part);
  if (!of) {
    const seen = new Set<string>();
    of = NAMES.filter((from) => {
      if (from === 'glass') return GLASSY.includes(part);
      const same = JSON.stringify([partOf(part, from, 'dark'), partOf(part, from, 'light')]);
      return !seen.has(same) && !!seen.add(same);
    });
    offered.set(part, of);
  }
  return of;
}
/** the one offered that is as this one is there */
export function alike(part: Part, from: From): From {
  if (offers(part).includes(from)) return from;
  const same = (f: From) => JSON.stringify([partOf(part, f, 'dark'), partOf(part, f, 'light')]);
  return offers(part).find((f) => f !== 'glass' && same(f) === same(from)) ?? 'nibify';
}

const px = (n: number) => `${+n.toFixed(2)}px`;
/** what the dials change, over what the parts say */
function turned(d: Design): Decls {
  const out: Decls = [];
  const set = (dial: Dial, tokens: (n: number) => Decls) => {
    const n = d.dials[dial];
    if (n !== null) out.push(...tokens(n));
  };
  set('panelRound', (n) => [['--sk-panel-r', px(n)]]);
  set('panelLine', (n) => [['--sk-panel-edge', `inset 0 0 0 1px color-mix(in srgb, var(--nib-ink) ${n * 0.6}%, transparent)`]]);
  set('buttonRound', (n) => [['--sk-btn-r', `${n / 2}%`], ['--sk-pill-r', px(n * 0.24)], ['--sk-row-r', px(n * 0.16)]]);
  set('slabRound', (n) => [['--sk-slab-r', px(n * 0.26)]]);
  set('playRound', (n) => [['--sk-play-r', `${n / 2}%`]]);
  set('playGlow', (n) => [['--sk-play-edge', n ? `0 0 ${px(6 + n * 0.3)} ${px(n * 0.04 - 3)} color-mix(in srgb, var(--nib-brass) ${n}%, transparent)` : 'none']]);
  set('coverRound', (n) => [['--sk-cover-r', px(n)]]);
  set('coverShadow', (n) => [['--sk-frame', n ? `0 ${px(n * 0.2)} ${px(4 + n * 0.36)} ${px(-n * 0.12)} color-mix(in srgb, var(--nib-shade) ${Math.min(100, 40 + n * 0.6)}%, transparent)` : 'none']]);
  set('coverTilt', (n) => [['--sk-tilt', `${n / 100}`]]);
  set('coverHalo', (n) => [['--sk-halo', n ? `0 0 ${px(8 + n * 0.44)} ${px(n * 0.13)} color-mix(in srgb, var(--nib-aura, var(--nib-brass)) ${Math.min(100, 30 + n * 0.8)}%, transparent)` : '0 0 0 0 transparent']]);
  set('titleSize', (n) => [['--sk-title', px(n)]]);
  set('titleSpace', (n) => [['--sk-track', `${n / 100}em`]]);
  set('titleWeight', (n) => [['--sk-weight', `${n}`]]);
  set('lineHigh', (n) => [['--sk-h', px(n)]]);
  set('volumeHigh', (n) => [['--sk-vol-h', `${n}`]]);
  if (d.font) out.push(['--nib-display', `'${d.font}'`]);
  return out;
}
/** what's written on a part, about: the room's ink */
const INKS: Record<Side, string> = { dark: '#ece4d8', light: '#2c2620' };
/** A colour picked, as dark or as light as the words on it need it: the same colour by night and by day. */
export function legible(colour: string, side: Side, need = 7): string {
  let c = colour;
  for (let k = 0.05; contrast(c, INKS[side]) < need && k <= 1; k += 0.05) c = composite(side === 'dark' ? '#0c0a08' : '#ffffff', k, colour);
  return c;
}
/** …and the colours that are picked for it by hand, over those */
function painted(d: Design, side: Side): Decls {
  const { panels, buttons, slab, play, line, knob } = d.paints;
  const flat = (c: string) => `linear-gradient(${c}, ${c})`;
  const out: Decls = [];
  if (panels && d.parts.panels !== 'glass') out.push(['--sk-panel', legible(panels, side)]);
  if (buttons) out.push(['--sk-btn', legible(buttons, side, 5)], ...(d.parts.buttons === 'nibify' ? [['--sk-btn-on', `color-mix(in srgb, var(--nib-ink) 16%, ${legible(buttons, side, 5)})`] as [string, string]] : []));
  if (slab) out.push(['--sk-slab', legible(slab, side, 5)]);
  if (play) out.push(['--sk-play', play], ['--sk-play-ink', contrast(play, '#14110e') > contrast(play, '#ffffff') ? '#14110e' : '#ffffff']);
  if (line) out.push(['--sk-fill', flat(line)]);
  if (knob) out.push(['--sk-knob', knob], ['--sk-vol-fill', flat(knob)]);
  return out;
}
/** a panel's background with more under it: the room's own colour, or a material on top */
function backed(value: string, d: Design, from: From): string {
  let layers = value === 'initial' ? [] : split(value, ',');
  if (d.texture) layers = [...(d.texture === 'none' ? [] : ['var(--nib-texture, none)']), ...layers.filter((l) => !l.startsWith('var(--nib-texture'))];
  const solid = d.dials.panelSolid;
  if (solid === null && !d.texture) return value;
  // (a plain colour can only lie at the bottom: made a picture of itself, there's room under it)
  const flat = (c: string) => `linear-gradient(${c}, ${c})`;
  const last = layers.at(-1);
  if (last && !/gradient\(|url\(|^var\(--nib-texture/.test(last)) layers = [...layers.slice(0, -1), flat(last)];
  const base = solid ?? (from === 'nibify' ? 72 : 0);
  if (base) layers.push(flat(`color-mix(in srgb, var(--nib-panel) ${base}%, transparent)`));
  return layers.join(', ') || 'none';
}
/** which part a rule is of, by what it lays on or where it is */
function ruleOf({ selector, decls }: Rule): Part | null {
  for (const [, v] of decls) for (const [, t] of v.matchAll(/(--sk-[\w-]+)/g)) if (PART_OF.has(t!) && t !== '--sk-knob-rim') return PART_OF.get(t!)!;
  return /acc-title|nib-np-info|nib-np-head|context-item-link/.test(selector) ? 'letters' : /acc-(card|tile|cover|name)/.test(selector) ? 'covers' : /playback/.test(selector) ? 'line' : /globalNav form/.test(selector) ? 'slab' : null;
}
/** (a theme's rule for its own things: by where it is alone) */
const placeOf = ({ selector }: Rule): Part =>
  /acc-title|nib-np-info|nib-np-head|context-item-link/.test(selector) ? 'letters' : /acc-(card|tile|cover)/.test(selector) ? 'covers' : /playback/.test(selector) ? 'line' : /player-controls/.test(selector) ? 'slab' : 'panels';
const MINE = ':root[data-nib-made]';
/** Spotify's own greys are for its plain window: over a scene, which takes the album's colours, a solid one stays the theme's
 *  brown or green beside them. There they're so much of the ink, clear, and by day a clear white, not a hard one. */
const CLEAR_DARK: Decls = [['--sk-tone', 'color-mix(in srgb, var(--nib-ink) 8%, transparent)'], ['--sk-tone-on', 'color-mix(in srgb, var(--nib-ink) 15%, transparent)'], ['--sk-line-off', 'color-mix(in srgb, var(--nib-ink) 24%, transparent)']];
// fixed colour: white, as clear as the light rooms' own glass
const CLEAR: Decls = [['--sk-tone', 'color-mix(in srgb, #ffffff 50%, transparent)'], ['--sk-tone-on', 'color-mix(in srgb, #ffffff 82%, transparent)'], ['--sk-line-off', 'color-mix(in srgb, var(--nib-ink) 20%, transparent)']];
const written = (selector: string, decls: Decls): string => (decls.length ? `${selector} { ${decls.map(([k, v]) => `${k}: ${v}`).join('; ')} }\n` : '');
/** nibify's own parts have no rule of these; a dial turned on one does, for what it turns */
const TURNS: Partial<Record<Dial, [Part, RegExp]>> = {
  panelRound: ['panels', /^border-radius$/],
  panelLine: ['panels', /^(box-shadow|outline)$/],
  panelSolid: ['panels', /^background$/],
  buttonRound: ['buttons', /^border-radius$/],
  slabRound: ['slab', /^border-radius$/],
  playRound: ['play', /^border-radius$/],
  playGlow: ['play', /^box-shadow$/],
  coverRound: ['covers', /^border-radius$/],
  coverShadow: ['covers', /^box-shadow$/],
  coverHalo: ['covers', /^--nib-halo$/],
  titleSize: ['letters', /^(font|letter-spacing)$/],
  titleSpace: ['letters', /^(font|letter-spacing)$/],
  titleWeight: ['letters', /^(font|letter-spacing)$/],
  lineHigh: ['line', /^height$/],
};

/** The whole sheet of it, under `:root[data-nib-made]`. */
export function skinOf(d: Design): string {
  const from = (p: Part) => d.parts[p];
  const all = [...new Set(PARTS.map(from))];
  let css = '';
  const dials = turned(d);
  for (const side of ['dark', 'light'] as const) {
    const says = new Map<string, string>();
    for (const f of all) for (const [k, v] of stuffOf(f, side)) says.set(k, v);
    // (what a lit edge is: the ink in the dark, white by day)
    for (const [k, v] of saysOf('midnight', side)) if (k === '--sk-lit') says.set(k, v);
    for (const p of PARTS) for (const [k, v] of partOf(p, from(p), side)) says.set(k, v);
    // (nibify's volume beside a theme's line would fill as that does)
    if (from('knob') === 'nibify' && from('line') !== 'nibify') says.set('--sk-vol-fill', 'linear-gradient(var(--nib-brass), var(--nib-brass))');
    // (Spotify's plain handle beside a theme's line: the volume fills as the song does, or one was white and the other in colour)
    if (from('knob') === 'spotify' && isPainted(from('line'))) {
      says.set('--sk-vol-fill', 'var(--sk-fill)');
      // (…and is cut to the same shape: stars, both of them. Tide's was right as it is, the owner's word)
      if (from('line') !== 'tide' && (says.get('--sk-cut') ?? 'initial') !== 'initial') for (const [k, v] of [['--sk-vol-cut', 'var(--sk-cut)'], ['--sk-vol-cut-h', 'var(--sk-cut-h)'], ['--sk-vol-groove', 'var(--sk-groove)'], ['--sk-vol-hold', '1']] as const) says.set(k, v);
    }
    for (const [k, v] of [...dials, ...painted(d, side)]) says.set(k, v);
    if (from('panels') !== 'glass') {
      const now = says.get('--sk-panel') ?? 'initial';
      const then = backed(now, d, from('panels'));
      if (then !== now) says.set('--sk-panel', then);
    }
    const size = d.dials.knobSize;
    if (size !== null) for (const [k, plain] of [['--sk-knob-w', 10], ['--sk-knob-h', 20]] as const) says.set(k, `${+((Number(says.get(k)) || plain) * (size / 100)).toFixed(1)}`);
    if (isPainted(d.behind)) for (const [k, v] of side === 'light' ? CLEAR : CLEAR_DARK) if (says.has(k)) says.set(k, v);
    if (d.behind === 'spotify') for (const { selector, decls } of RULES) if (selector === homeOf('spotify') || (side === 'light' && selector === homeOf('spotify') + LIGHT)) for (const [k, v] of decls) if (k === '--sk-window' || k === '--nib-paint') says.set(k, v);
    // (each side by itself, or what only the dark says would be there by day too; and over glass, whose handle is said for it)
    css += written(MINE + (side === 'light' ? LIGHT : `:not(${LIGHT})`), [...says].filter(([k, v]) => v !== 'initial' || PART_OF.get(k) === 'knob'));
    // (said on the window, a colour is the window's: an open record, in its own colours, says those with any over again. What
    // plays one is in the accent where the player's own button is Spotify's: skins.css)
    const greens: Record<string, string> = { '--sk-play': 'var(--nib-brass)', '--sk-play-ink': 'var(--nib-on-brass)' };
    const again = [...says].filter(([k, v]) => v.includes('var(--') && PART_OF.has(k) && PART_OF.get(k) !== 'panels');
    css += written(`:where(${MINE} [data-nib-page='${side}'])`, again.map(([k, v]) => [k, from('play') === 'spotify' ? (greens[k] ?? v) : v]));
  }
  const lay = (p: Part): RegExp | null => {
    if (from(p) !== 'nibify' && from(p) !== 'glass') return /./;
    const on = (Object.keys(TURNS) as Dial[]).filter((k) => TURNS[k]![0] === p && d.dials[k] !== null).map((k) => TURNS[k]![1].source);
    if (p === 'letters' && (d.font || d.capitals)) on.push('^(font|letter-spacing)$');
    // (the lines ask for theirs by themselves)
    if (d.paints[p as PaintedPart] && p !== 'line' && p !== 'knob') on.push(p === 'slab' ? '^(background|border-radius)$' : '^(background|color|fill)$');
    if (p === 'panels' && d.texture && from(p) !== 'glass') on.push('^background$');
    if (from(p) === 'glass') return on.length ? new RegExp(on.filter((s) => s.includes('radius')).join('|') || '^$') : null;
    return on.length ? new RegExp(on.join('|')) : null;
  };
  for (const rule of RULES) {
    if (isRoot(rule.selector.split(', ')[0]!)) continue;
    if (isPainted(d.behind) && rule.selector.startsWith(homeOf('spotify') + LIGHT)) continue;
    const theme = /\[data-nib-scene='(\w+)'\]/.exec(rule.selector)?.[1];
    const whose = rule.selector.startsWith(ALL + ':not([data-nib-plain]') ? 'scene' : theme;
    const selector = rule.selector.replace(/:not\(\[data-nib-plain\][^)]*\)/g, '').replace(/\[data-nib-scene(='\w+')?\]/g, '[data-nib-made]');
    if (whose === 'scene') {
      if (isPainted(d.behind)) css += written(selector, rule.decls);
    } else if (theme) {
      // (a rule that only says tokens over again: each goes with its part)
      const [mine, others] = [rule.decls.filter(([k]) => PART_OF.has(k)), rule.decls.filter(([k]) => !PART_OF.has(k))];
      const p = placeOf(rule);
      const grey = others.some(([k]) => k === 'filter');
      const says = saysOf(theme as From, rule.selector.includes(LIGHT) ? 'light' : 'dark');
      css += written(selector, [
        ...mine.filter(([k]) => from(PART_OF.get(k)!) === theme || (k.startsWith('--sk-back') && from(p) === theme)).map(([k, v]): [string, string] => [k, whole(v, PART_OF.get(k)!, says)]),
        ...(from(p) === theme && (!grey || d.grey !== false) ? others : []),
      ]);
    } else {
      const p = ruleOf(rule);
      const what = p && lay(p);
      if (what) css += written(selector, rule.decls.filter(([k]) => what.test(k)));
    }
  }
  if (d.grey) {
    const noir = RULES.find((r) => r.decls.some(([k]) => k === 'filter'));
    if (noir && from('covers') !== 'noir') css += written(noir.selector.replace(/\[data-nib-scene='\w+'\]/g, '[data-nib-made]'), noir.decls);
  }
  if (d.capitals) css += `${MINE} body.nibify .acc-page .acc-title { text-transform: uppercase }\n`;
  if (isPainted(d.behind) || d.behind === 'plain' || d.behind === 'spotify') css += `${MINE} { --nib-amb-k: 0% !important; --nib-glow-k: 0% !important }\n${MINE} .nib-dance > i { display: none }\n`;
  return css;
}

const SPREAD = new Map<string, string>();
/** skinOf's sheet as the window gets it: its rules spread out, as the built theme's are, or the browser tries each of them on
 *  every part of the window. The selectors are few and the same at each turn of a slider: kept. */
export const filed = (css: string): string =>
  css.replace(/^(.+?) \{ /gm, (_, selector: string) => {
    if (!SPREAD.has(selector)) SPREAD.set(selector, commas(selector).flatMap(spread).join(', '));
    return `${SPREAD.get(selector)} { `;
  });

/** One part of a theme by itself, for a picture of it in Settings: its tokens as a style, over whatever the window has now. */
export const styleOf = (part: Part, from: From, side: Side): string =>
  [...stuffOf(from, side), ...partOf(part, from, side), ...(from === 'nibify' ? [] : ([['--sk-lit', saysOf('midnight', side).get('--sk-lit')!]] as Decls))].map(([k, v]) => `${k}:${v}`).join(';');
/** the material a panel has by itself */
export const textureIn = (d: Design) => (d.texture === 'none' ? null : (d.texture ?? (isPainted(d.parts.panels) ? MATERIAL[d.parts.panels] : null)));
/** what a dial stands at now: turned, or as the part it's on has it, where that's a plain number */
export function dialNow(d: Design, dial: Dial, side: Side): number {
  const mine = d.dials[dial];
  if (mine !== null) return mine;
  const token: Partial<Record<Dial, [Part, string]>> = { panelRound: ['panels', '--sk-panel-r'], coverRound: ['covers', '--sk-cover-r'], titleSize: ['letters', '--sk-title'], titleWeight: ['letters', '--sk-weight'], lineHigh: ['line', '--sk-h'], volumeHigh: ['knob', '--sk-vol-h'] };
  const at = token[dial];
  const says = at && saysOf(d.parts[at[0]], side).get(at[1]);
  const n = says ? parseFloat(says) : NaN;
  const [low, high, plain] = DIALS[dial];
  // (corners by the hundred: how round they are of all they can be, from what they're said in)
  const round: Partial<Record<Dial, [Part, string, number]>> = { buttonRound: ['buttons', '--sk-btn-r', 0.2], slabRound: ['slab', '--sk-slab-r', 0.26], playRound: ['play', '--sk-play-r', 0.26] };
  const of = round[dial];
  const r = of && saysOf(d.parts[of[0]], side).get(of[1]);
  if (r) return Math.min(high, Math.round(parseFloat(r) * (r.includes('%') ? 2 : 1 / of[2])) || 0);
  return Number.isFinite(n) && n >= low && n <= high ? n : plain;
}
