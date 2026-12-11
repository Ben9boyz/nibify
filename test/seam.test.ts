// Only the Spotify adapter may touch `Spicetify.*` (CLAUDE.md, spec #1).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ADAPTER = join('src', 'spotify', 'spicetify.ts');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

// Code that reaches for the global: `Spicetify.x`, `Spicetify?.x`, `globalThis.Spicetify`. Comments don't count.
const TOUCHES = /\bSpicetify\s*\??\.|\.Spicetify\b|\[['"]Spicetify['"]\]/;
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/.*$/gm, '');

it('nothing but the adapter talks to Spicetify', () => {
  const offenders = files('src').filter((f) => f !== ADAPTER && TOUCHES.test(code(readFileSync(f, 'utf8'))));
  expect(offenders).toEqual([]);
});
