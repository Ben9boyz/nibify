// Only the Spotify adapter may touch `Spicetify.*` (CLAUDE.md, spec #1).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ADAPTER = join('src', 'spotify', 'spicetify.ts');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

// Any use of the global in code (`Spicetify.x`, `const { Player } = Spicetify`, `globalThis['Spicetify']`).
// Comments don't count.
const TOUCHES = /\bSpicetify\b/;
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/.*$/gm, '');

it('nothing but the adapter talks to Spicetify', () => {
  const offenders = files('src').filter((f) => f !== ADAPTER && TOUCHES.test(code(readFileSync(f, 'utf8'))));
  expect(offenders).toEqual([]);
});
