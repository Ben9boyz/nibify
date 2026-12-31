// Forest's branches round the player (src/lib/vines.ts, vinesOn.svelte.ts), and what the turntable stands on in each theme.
import { baseOf, deckNow } from '../src/lib/bases';
import { themeMade } from '../src/lib/design';
import { loadSettings, setDeck, setLook, setRoomScheme, settings } from '../src/lib/settings.svelte';
import { skinOf } from '../src/lib/skin';
import { PAINTED_NAMES, THEME_NAMES } from '../src/lib/themes';
import { drawn, PAD, treeRound, type Tree } from '../src/lib/vines';
import { startVines } from '../src/lib/vinesOn.svelte';
import { flushSync } from 'svelte';

const numbers = (d: string): [number, number][] => {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2]!, n[i * 2 + 1]!]);
};
const parts = (t: Tree) => Object.values(t) as string[];

describe('the branches', () => {
  it('are the same each time, and all there: wood, bark, leaves in both colours', () => {
    for (const what of ['panel', 'bar'] as const) {
      const tree = treeRound(what, 1400, what === 'bar' ? 72 : 700)!;
      expect(treeRound(what, 1400, what === 'bar' ? 72 : 700)).toEqual(tree);
      for (const d of parts(tree)) expect(d.length).toBeGreaterThan(100);
      expect(drawn(tree)).not.toMatch(/NaN|undefined|Infinity/);
      expect(tree.one.split('M').length).toBeGreaterThan(tree.two.split('M').length);
    }
  });

  it('keep to the edge: never further out than there is room for, never far in over what is played', () => {
    const [w, h] = [420, 700];
    for (const d of parts(treeRound('panel', w, h)!))
      for (const [x, y] of numbers(d)) {
        expect(Math.min(x, y, w - x)).toBeGreaterThanOrEqual(-PAD);
        expect(Math.min(x, y, w - x)).toBeLessThanOrEqual(30);
      }
    for (const [x, y] of numbers(treeRound('bar', 1400, 72)!.limbs)) if (x > 40 && x < 1360) expect(y).toBeLessThan(14);
  });

  it('are left out where there is no room for any', () => {
    expect(treeRound('panel', 0, 0)).toBeNull();
    expect(treeRound('bar', 100, 72)).toBeNull();
    expect(parts(treeRound('panel', 161, 41)!).join('')).not.toMatch(/NaN/);
  });

  it('grow in Forest, and in a theme of your own with its panels, and nowhere else', () => {
    const stop = startVines();
    const there = () => (flushSync(), !!document.querySelector('.nib-vines'));
    document.body.innerHTML = '<div class="Root__top-container"></div>';
    for (const look of ['forest', 'starlight', 'album'] as const) {
      setLook(look);
      expect([look, there()]).toEqual([look, look === 'forest']);
    }
    setLook('forest');
    setLook('custom');
    expect(there()).toBe(true);
    settings.design.parts.panels = 'nibify';
    expect(there()).toBe(false);
    settings.design.parts.panels = 'forest';
    expect(there()).toBe(true);
    stop();
    expect(document.querySelector('.nib-vines')).toBeNull();
    setLook('album');
    document.body.innerHTML = '';
  });
});

describe('the turntable’s base', () => {
  afterEach(() => {
    localStorage.clear();
    setDeck('acrylic');
    setDeck('theme');
    setRoomScheme('auto');
    setLook('album');
  });

  it('is the theme’s: wood in Forest, by night and by day; one with none of its own keeps the one picked', () => {
    setDeck('steel');
    setDeck('theme');
    setLook('forest');
    expect(deckNow()).toBe('wood');
    setRoomScheme('light');
    expect(deckNow()).toBe('oak');
    for (const look of ['album', 'midnight', 'tide'] as const) {
      setLook(look);
      expect(deckNow()).toBe('steel');
    }
  });

  it('one picked by hand stays, whatever the theme; what was kept before is followed until then', () => {
    localStorage.setItem('nibify:settings', JSON.stringify({ deck: 'acrylic' }));
    expect(loadSettings()).toMatchObject({ deck: 'acrylic', deckTheme: true });
    setLook('forest');
    setDeck('white');
    expect(deckNow()).toBe('white');
    expect(loadSettings()).toMatchObject({ deck: 'white', deckTheme: false });
  });

  it('there is one for each theme but Aurora and Tide, which are left as they were', () => {
    expect(THEME_NAMES.filter((t) => !baseOf(t, 'dark') || !baseOf(t, 'light'))).toEqual(['midnight', 'tide']);
  });
});

it('the volume is cut to the shape the song’s line has, where that has one; Tide’s is left as it was', () => {
  const cut = PAINTED_NAMES.filter((t) => themeMade(t) && /--sk-vol-cut: var\(--sk-cut\)/.test(skinOf(themeMade(t)!)));
  expect(cut).toContain('starlight');
  expect(cut).not.toContain('tide');
  expect(cut).not.toContain('forest');
});
