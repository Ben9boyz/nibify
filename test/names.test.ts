// A colour or size asked for by a name nobody gives (var(--nib-…)) fails without a word: the text just takes the
// colour around it. Every name used has to be given somewhere, or come with something to fall back on.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(css|svelte|ts|js)$/.test(f.name) ? [join(dir, f.name)] : []));

it('uses no --nib- name that nothing gives', () => {
  const all = [...files('src'), ...files('vendor/spicetify-compact/spicetify')].map((f) => [f, readFileSync(f, 'utf8')] as const);
  const given = new Set<string>();
  // (given: `--nib-x:` in a stylesheet or a style attribute, `style:--nib-x`, or by name in the code)
  for (const [, text] of all) for (const m of text.matchAll(/(?<!var\(\s*)(--nib-[a-z0-9-]+)/g)) given.add(m[1]!);
  const missing = all.flatMap(([f, text]) => [...text.matchAll(/var\(\s*(--nib-[a-z0-9-]+)\s*\)/g)].filter((m) => !given.has(m[1]!)).map((m) => `${f}: ${m[1]}`));
  expect(missing).toEqual([]);
});

// `[class*='…'] *` finds everything under a class by a part of its name: the browser can't tell which classes matter, so
// any class changed on anything, anywhere in Spotify, has all that lies under it styled again (src/lib/sets.ts).
it('has no rule that makes every class change dear', () => {
  const dear = files('src')
    .concat(files('vendor/spicetify-compact/spicetify'))
    .filter((f) => f.endsWith('.css'))
    .flatMap((f) => [...readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/\[class[*^$|]?=[^\]]*\][^,{}]*?[\s>]\*[^,{}]*/g)].map((m) => `${f}: ${m[0]}`));
  expect(dear).toEqual([]);
});

// The same of the style (`[style*='…'] .card`): every step of a scroll or a glide is a change of one, and all it could mean under
// that was styled again. 6 ms a step on a page of 600 covers.
it('asks no style what it says for something inside it', () => {
  const dear = [...files('src'), ...files('vendor/spicetify-compact/spicetify')]
    .filter((f) => /\.css$/.test(f) || f.endsWith('accueil/index.js'))
    .flatMap((f) => [...readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/\[style[*^$|~]?=[^\]]*\]\)*[^,{}()'"`\n]*?\s*[\s>+~]\s*[.:#[\w*][^,{}\n]*/g)].map((m) => `${f}: ${m[0]}`));
  expect(dear).toEqual([]);
});

// Lines, frames and chips in see-through white are gone in a light room: the room's own ink instead
// (color-mix(in srgb, var(--nib-ink) 8%, transparent)).
it("has no see-through white in the 2D view's own styles", () => {
  const app = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
  const css = app.slice(app.indexOf('.acc-page { --acc-green'));
  // (all but the first line's own colours, which src/theme/nibify.css gives anew)
  expect(css.slice(css.indexOf('\n')).match(/rgba\(255, ?255, ?255[^)]*\)/g)).toBeNull();
});
