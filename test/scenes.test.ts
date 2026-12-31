// The themes' painted scenes (src/lib/scenes.ts) and what each theme is dressed in (src/theme/skins.css).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { auraColour, auraOf } from '../src/lib/aura';
import { contrast } from '../src/lib/ground';
import { sceneCode, SCENES } from '../src/lib/scenes';

const skins = readFileSync(join(__dirname, '../src/theme/skins.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
const block = (name: string) => skins.match(new RegExp(`:root\\[data-nib-scene='${name}'\\] \\{([^}]*)\\}`))?.[1] ?? '';

describe('a theme', () => {
  it.each(Object.keys(SCENES) as (keyof typeof SCENES)[])('%s: its scene moves, and takes on the album', (name) => {
    expect(SCENES[name]).toMatch(/\baura\(/);
    // (by day and by night; and nothing in it goes by the beat)
    expect(SCENES[name]).toMatch(/\b(dn\(|day\b)/);
    expect(SCENES[name]).not.toMatch(/beat/);
    const code = sceneCode(name);
    for (const u of ['one', 'two', 'much']) expect(code).toMatch(new RegExp(`uniform [^;]*\\b${u}\\b`));
    expect((code.match(/\{/g) ?? []).length).toBe((code.match(/\}/g) ?? []).length);
  });

  it.each(Object.keys(SCENES))('%s: is dressed from top to toe', (name) => {
    for (const k of ['--nib-display', '--sk-btn', '--sk-btn-on', '--sk-slab', '--sk-panel', '--sk-play', '--sk-play-ink', '--sk-fill', '--sk-groove', '--sk-cover-r', '--sk-frame']) expect(block(name)).toContain(`${k}:`);
    // (a picture: full screen gives it a size, which a plain colour can't have, and Forest's bar was gone)
    expect(block(name)).toMatch(/--sk-fill: [^;]*gradient\([^;]*\);/);
  });

  // (a shelf, a strip of film, a snapshot's card: behind the cover, never over it or in the way of a press)
  it.each(['forest', 'noir', 'paper'])('%s: its covers stand in something, for a card and a tile alike', (name) => {
    expect(skins).toMatch(new RegExp(`data-nib-scene='${name}'\\][^{]*:is\\(\\.acc-card, \\.acc-tile\\)::after \\{\\s*--sk-back-on: ''`));
    const laid = skins.match(/:is\(\.acc-card, \.acc-tile\)::after \{([^}]*content: var\(--sk-back-on, none\)[^}]*)\}/)?.[1] ?? '';
    expect(laid).toMatch(/z-index: -1/);
    expect(laid).toMatch(/pointer-events: none/);
  });

  it('and the player bar is the theme’s own, never in the playing album’s colour', () => {
    for (const [, rule] of skins.matchAll(/\.main-nowPlayingBar-container[^{]*\{([^}]*)\}/g)) expect(rule).not.toMatch(/--nib-aura/);
  });

  it('Starlight’s stars are drawn to the pixel, and lean with the pointer by a few pixels at the very most', () => {
    expect(SCENES.starlight).toMatch(/core \+ 0\.5 \* px/);
    // (the album's colours are the sky's, never the stars'; and no lines are drawn between them)
    expect(sceneCode('starlight')).toMatch(/smoothstep\(0\.1, 0\.95, p\.y\)\), 0\.0\)/);
    expect(SCENES.starlight).not.toMatch(/line1|joined/);
    const live = readFileSync('src/lib/live.ts', 'utf8');
    expect(live).toMatch(/theme === 'starlight' \? box\.w \* \(devicePixelRatio/);
    expect(Number(readFileSync('src/lib/brush.ts', 'utf8').match(/const LEAN = ([\d.]+)/)![1]) * 1394).toBeLessThan(5);
  });

  it('and no two have the same lettering', () => {
    const fonts = Object.keys(SCENES).map((n) => block(n).match(/--nib-display: ([^;]*)/)?.[1]);
    expect(new Set(fonts).size).toBe(fonts.length);
  });

  it.each(Object.keys(SCENES))('%s: only lettering with an italic of its own is slanted', (name) => {
    const css = readFileSync(join(__dirname, '../src/theme/fonts.css'), 'utf8');
    const own = block(name).match(/--nib-display: '([^']+)'/)![1];
    const italic = css.split('@font-face').some((f) => f.includes(`'${own}'`) && f.includes('font-style: italic'));
    if (!italic) expect(block(name)).toContain('--sk-slant: normal');
  });
});

it("the album's light stands off a dark room, and is pale in a light one", () => {
  const aura = auraOf(['#b42828', '#3c3cbe']);
  expect(contrast(auraColour(aura, 'light')!, '#1a1a1a')).toBeGreaterThan(contrast(auraColour(aura, 'dark')!, '#1a1a1a'));
});
