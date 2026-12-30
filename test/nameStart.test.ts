// A name too long for its line loses its end, never its beginning. An Arabic or Hebrew one, which starts on the right, lost its
// beginning: each line that's cut short takes its direction from the name on it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = join(__dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(svelte|css)$/.test(f));

it('a line cut short takes its direction from what is on it', () => {
  const rules = files.flatMap((f) => [...readFileSync(join(src, f), 'utf8').matchAll(/[^{}]*\{[^{}]*text-overflow: ellipsis;[^{}]*\}/g)].map((m) => [f, m[0]] as const));
  expect(rules.length).toBeGreaterThan(30);
  expect(rules.filter(([, css]) => !css.includes('unicode-bidi: plaintext;')).map(([f, css]) => `${f}: ${css.trim().split('\n')[0]}`)).toEqual([]);
});
