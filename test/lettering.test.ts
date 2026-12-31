import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { facesOf, startLettering } from '../src/lib/lettering';
import { PAINTED_NAMES } from '../src/lib/themes';

const read = (f: string) => readFileSync(join(__dirname, '../src/theme', f), 'utf8');
const fonts = read('fonts.css');
const there = () => [...document.querySelectorAll('style.nibify-fonts')].flatMap((s) => facesOf(s.textContent!).map((f) => f.family));

describe('the lettering', () => {
  it('starts with nibify’s own two, and a theme’s comes with the theme, once', async () => {
    const root = document.documentElement;
    const stop = startLettering(fonts);
    expect(new Set(there())).toEqual(new Set(['Fraunces', 'Manrope']));
    root.style.setProperty('--nib-display', "'Gilda Display'");
    for (const scene of ['jazz', 'noir', 'jazz']) {
      root.dataset.nibScene = scene;
      await Promise.resolve();
    }
    expect(there().filter((f) => f === 'Gilda Display')).toHaveLength(1);
    expect(there()).not.toContain('Tilt Neon');
    stop();
    expect(there()).toEqual([]);
    root.style.removeProperty('--nib-display');
    delete root.dataset.nibScene;
  });

  it('every theme’s is among them', () => {
    const families = facesOf(fonts).map((f) => f.family);
    const skins = read('skins.css').replace(/\/\*[^]*?\*\//g, '');
    for (const t of PAINTED_NAMES) {
      const own = skins.match(new RegExp(`:root\\[data-nib-scene='${t}'\\] \\{([^}]*)\\}`))![1]!;
      expect(families).toContain(own.match(/--nib-display: '([^']+)'/)![1]);
    }
  });
});
