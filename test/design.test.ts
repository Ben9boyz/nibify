// Themes of your own: each ready-made one can be made again from its parts, and parts of several go together.
import { all, cleanDesign, cleanOwn, DIAL_NAMES, DIALS, freshDesign, fromCode, madeAs, PAINTED_PARTS, PARTS, themeMade, thrown, toCode, type From } from '../src/lib/design';
import { weight } from '../scripts/spreadRule.mjs';
import { alike, dialNow, filed, offers, partOf, rulesOf, saysOf, skinOf, split } from '../src/lib/skin';
import { contrast } from '../src/lib/ground';
import skins from '../src/theme/skins.css?raw';
import { isPainted, PAINTED_NAMES, PLAIN_NAMES, THEME_NAMES } from '../src/lib/themes';

const SIDES = ['dark', 'light'] as const;
/** the tokens a made sheet has on the window, on one side */
const tokens = (css: string, side: 'dark' | 'light') =>
  new Map(rulesOf(css).filter((r) => r.selector === `:root[data-nib-made]${side === 'light' ? "[data-ground='light']" : ":not([data-ground='light'])"}`).flatMap((r) => r.decls));
/** a value with every token of the theme's in it written out */
const full = (value: string, says: Map<string, string>, deep = 0): string => (deep > 9 ? value : value.replace(/var\((--(?:sk-|nib-display|nib-shadow)[\w-]*)\)/g, (all, t: string) => (says.has(t) ? full(says.get(t)!, says, deep + 1) : all)));
/** all its parts from one theme (what a theme's made of now is a few of them: `themeMade`) */
const ready = (theme: string) => skinOf(isPainted(theme) ? { ...madeAs(theme).design, ...{ parts: all(theme), dials: freshDesign().dials, texture: null } } : madeAs(theme).design);

describe('a ready-made theme, made again from its parts', () => {
  for (const theme of ['spotify', ...THEME_NAMES] as From[])
    it(theme, () => {
      const css = ready(theme);
      for (const side of SIDES) {
        const [its, made] = [saysOf(theme, side), tokens(css, side)];
        expect(its.size).toBeGreaterThan(20);
        for (const [k, v] of its) expect([side, k, full(made.get(k) ?? '(none)', made)]).toEqual([side, k, full(v, its)]);
      }
      // (and every rule that lays them on, or is that theme's alone)
      const there = rulesOf(css);
      for (const rule of rulesOf(skins)) {
        const whose = /\[data-nib-scene='(\w+)'\]/.exec(rule.selector.replace(/:not\([^)]*\)/g, ''))?.[1];
        if (/^:root(\[[^\]]*\])+(, |$)/.test(rule.selector) || rule.selector.startsWith(":root[data-nib-look") || (whose && whose !== theme)) continue;
        if (rule.selector.includes(':not([data-nib-plain]') && !isPainted(theme)) continue;
        const tail = rule.selector.split(', :root').at(-1)!.replace(/^.*?\s(?=body|\.Root)/, '');
        const same = there.filter((r) => r.selector.split(', :root').at(-1)!.replace(/^.*?\s(?=body|\.Root)/, '') === tail).flatMap((r) => r.decls.map(([k]) => k));
        for (const [k] of rule.decls) expect([tail, same.includes(k)]).toEqual([tail, true]);
      }
    });

  it('as it comes is a clean base with a thing or two of its own; Aurora is all its own', () => {
    for (const t of PAINTED_NAMES) {
      const made = themeMade(t);
      if (t === 'midnight') {
        expect(made).toBeNull();
        expect(madeAs(t).design.parts).toEqual(all(t));
        continue;
      }
      expect(madeAs(t).design).toEqual(made);
      // (the covers as Aurora's, but for Forest's on their shelves, the volume quiet: the owner's; Tide is left as it was)
      expect(made).toMatchObject({ behind: t, colours: t, parts: { knob: 'spotify', covers: t === 'tide' ? 'spotify' : t === 'forest' ? 'forest' : 'midnight' } });
      expect(PARTS.filter((p) => made!.parts[p] === t)).toEqual(t === 'tide' ? ['line'] : ['letters', 'panels', 'buttons', 'slab', 'play', ...(t === 'forest' ? ['covers'] : []), 'line']);
    }
  });

  it('nibify’s own, and Liquid Glass, ask for nothing', () => {
    for (const look of ['album', 'glass']) {
      const css = ready(look);
      expect(rulesOf(css).every((r) => r.selector.startsWith(':root[data-nib-made]:not(') || r.selector.startsWith(":root[data-nib-made][data-ground='light']") || r.selector.startsWith(':where(:root[data-nib-made] [data-nib-page='))).toBe(true);
      for (const side of SIDES) expect([...tokens(css, side)].filter(([k, v]) => v !== 'initial' && k !== '--sk-lit' && !k.startsWith('--sk-knob') && !k.startsWith('--sk-shine') && k !== '--sk-vol-fill')).toEqual([]);
    }
    expect(madeAs('glass').design.parts.panels).toBe('glass');
  });
});

describe('parts of several', () => {
  it('a part brings its own of what it borrowed from the rest', () => {
    const d = freshDesign();
    // (Blossom's handle is cut from its play button's colour)
    for (const from of PAINTED_NAMES)
      for (const part of PARTS) {
        const one = { ...d, parts: { ...d.parts, [part]: from } };
        const css = skinOf(one);
        for (const side of SIDES) {
          const made = tokens(css, side);
          const its = saysOf(from, side);
          for (const [k] of partOf(part, from, side)) if (its.has(k)) expect([from, side, k, full(made.get(k)!, made)]).toEqual([from, side, k, full(its.get(k)!, its)]);
          // …and nothing it's made of is missing
          for (const [k, v] of made) for (const [, t] of v.matchAll(/var\((--sk-[\w-]+)\)/g)) expect([from, part, k, t, made.has(t!)]).toEqual([from, part, k, t, true]);
        }
      }
  });

  it('a stuff’s name is one theme’s alone', () => {
    const of = new Map<string, Set<string>>();
    const parts = new Set(PARTS.flatMap((p) => partOf(p, 'midnight', 'dark').map(([k]) => k)));
    for (const t of ['spotify', ...PAINTED_NAMES] as From[]) for (const [k, v] of saysOf(t, 'dark')) if (!parts.has(k) && k !== '--sk-lit') of.set(k, (of.get(k) ?? new Set()).add(v));
    expect([...of].filter(([, v]) => v.size > 1).map(([k]) => k)).toEqual([]);
  });

  it('what’s turned by hand is over what the parts say, where nibify’s own has no rule for it too', () => {
    const d = freshDesign();
    Object.assign(d.dials, { panelRound: 30, coverRound: 20, lineHigh: 8, panelSolid: 90, titleSize: 40 });
    let css = skinOf(d);
    expect(tokens(css, 'dark').get('--sk-panel-r')).toBe('30px');
    const nav = rulesOf(css).filter((r) => r.selector.includes('.Root__nav-bar')).flatMap((r) => r.decls.map(([k]) => k));
    expect(nav).toContain('border-radius');
    expect(nav).toContain('background');
    expect(nav).not.toContain('box-shadow');
    d.parts.panels = 'spotify';
    css = skinOf(d);
    // (a plain colour under another is no background at all)
    const panel = split(tokens(css, 'dark').get('--sk-panel')!, ',');
    expect(panel.every((l) => /gradient\(|url\(|^var\(--nib-texture/.test(l))).toBe(true);
  });

  it('a colour picked for a part: read on by night and by day, and nothing it lays on is left without', () => {
    for (const base of ['nibify', 'noir', 'jazz'] as From[])
      for (const part of PAINTED_PARTS)
        for (const colour of ['#ffffff', '#000000', '#e23b2e', '#ffe14a']) {
          const d = freshDesign();
          for (const p of PARTS) d.parts[p] = base;
          d.paints[part] = colour;
          const css = skinOf(d);
          const before = skinOf({ ...d, paints: freshDesign().paints });
          for (const side of SIDES) {
            const made = tokens(css, side);
            const ink = side === 'dark' ? '#ece4d8' : '#2c2620';
            const on = { panels: '--sk-panel', buttons: '--sk-btn', slab: '--sk-slab' }[part as 'panels'];
            if (on) expect(contrast(made.get(on)!, ink)).toBeGreaterThanOrEqual(4.9);
            if (part === 'play') expect(contrast(made.get('--sk-play')!, made.get('--sk-play-ink')!)).toBeGreaterThan(4);
            for (const r of rulesOf(css)) for (const [k, v] of r.decls) for (const [, t] of v.matchAll(/var\((--sk-[\w-]+)\)/g)) expect([base, part, side, r.selector, k, t, made.has(t!) || before.includes(`${r.selector} {`) || r.decls.some(([o]) => o === t)]).toEqual([base, part, side, r.selector, k, t, true]);
          }
        }
    expect(cleanDesign({ paints: { play: 'red;}', line: '#ABCDEF' } }).paints).toMatchObject({ play: null, line: '#abcdef' });
  });

  it('each part offers what differs, and what isn’t offered has its like', () => {
    for (const p of PARTS) {
      const of = offers(p);
      expect(of).toContain('nibify');
      expect(of.length).toBeGreaterThan(8);
      for (const t of PLAIN_NAMES) expect(of).toContain(alike(p, t));
    }
  });
});

describe('what is saved or pasted', () => {
  it('comes back the same; what isn’t a theme doesn’t', () => {
    const own = cleanOwn({ id: 'x', name: 'Blå natt 🌙', ...madeAs('noir') })!;
    own.design.dials.coverRound = 12;
    const back = fromCode(`here you go: ${toCode(own)} `)!;
    expect({ ...back, id: 'x' }).toEqual(own);
    expect(back.id).not.toBe('x');
    for (const no of ['', 'hello', 'nibify-theme:', 'nibify-theme:%%%', `nibify-theme:${btoa('nope')}`]) expect(fromCode(no)).toBeNull();
  });

  it('nothing gets into the style sheet by it', () => {
    const d = cleanDesign({ font: "x'; } body { display: none", blend: ['red', '#ABCDEF'], parts: { panels: "a']{}", play: 'jazz' }, behind: 'constructor', colours: '__proto__', dials: { coverRound: 9999, lineHigh: '3px' }, dim: NaN });
    expect(d).toMatchObject({ font: 'x  body  display none', colours: null, behind: 'cover', dim: 0 });
    expect(d.blend[1]).toBe('#abcdef');
    expect(d.parts).toMatchObject({ panels: 'nibify', play: 'jazz' });
    expect(d.dials).toMatchObject({ coverRound: DIALS.coverRound[1], lineHigh: null });
    expect(cleanDesign(null)).toEqual(freshDesign());
  });

  it('one thrown together is always a whole theme', () => {
    let n = 0.137;
    const roll = () => (n = (n * 9301 + 0.49297) % 1);
    for (let i = 0; i < 200; i++) {
      const { design } = thrown(roll);
      expect(cleanDesign(design)).toEqual(design);
    }
    for (const dial of DIAL_NAMES) for (const side of SIDES) expect(dialNow(madeAs('jazz').design, dial, side)).toBeTypeOf('number');
  });
});

it("the window's sheet of an own theme is the same rules, spread so the browser can file them", () => {
  for (const base of ['nibify', 'noir', 'starlight', 'glass'] as const) {
    const css = skinOf(madeAs(base).design);
    const [was, now] = [rulesOf(css), rulesOf(filed(css))];
    expect(now.map((r) => r.decls)).toEqual(was.map((r) => r.decls));
    for (const [i, r] of now.entries()) {
      const [a, b] = [r, was[i]!].map(({ selector }) => split(selector, ',').map((s) => weight(s).join()));
      expect(new Set(a)).toEqual(new Set(b));
    }
    expect(split(now.map((r) => r.selector).join(','), ',').filter((s) => /[\s>+~]:(is|where)\([^()]*,[^()]*\)$/.test(s))).toEqual([]);
  }
  expect(filed(skinOf(madeAs('noir').design))).toContain(':is(.acc-tile)::after');
});

it('over a painted scene the bars and buttons are clear, so they go with the album’s light in it, not the theme’s own ground', () => {
  for (const name of PAINTED_NAMES) {
    const made = themeMade(name);
    if (!made || made.parts.slab !== 'spotify') continue;
    const tones = [...skinOf(made).matchAll(/--sk-tone(?:-on)?: ([^;}]+)/g)].map((m) => m[1]!);
    expect(tones.length, name).toBeGreaterThan(3);
    for (const t of tones) expect(t, name).toMatch(/transparent\)\s*$/);
  }
});
