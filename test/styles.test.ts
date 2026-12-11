// The parts' styles, read as text: things the DOM tests can't see.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PARTS = join(__dirname, '../src/parts');
const parts = readdirSync(PARTS)
  .filter((f) => f.endsWith('.svelte'))
  .map((f) => ({ file: f, css: readFileSync(join(PARTS, f), 'utf8').split('<style>')[1] ?? '' }));

describe("the parts' styles", () => {
  // Svelte scopes keyframes to their component, so an animation whose keyframes live elsewhere (nibify-old kept
  // `spin` in app.css) silently never runs: the sidebar's record stood still.
  it.each(parts)('$file: every animation has its keyframes in the same part', ({ css }) => {
    const used = [...css.matchAll(/animation(?:-name)?:\s*([a-z][\w-]*)/g)].map((m) => m[1]!).filter((n) => n !== 'none');
    const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!));
    expect(used.filter((n) => !defined.has(n))).toEqual([]);
  });
});
