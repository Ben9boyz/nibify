// The shade under the name on a Canvas may only move or leave where the name itself goes down to the video's foot: in a narrower
// window the name stays up, and was white on a white video.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = (part: string) => readFileSync(join(__dirname, `../src/parts/${part}.svelte`), 'utf8').split('<style>')[1]!;
/** the @container each rule with this selector stands in ('' for none) */
const inside = (text: string, selector: string) =>
  [...text.matchAll(new RegExp(`^( *)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gm'))].map((m) => (m[1]!.length > 2 ? text.slice(0, m.index).match(/@container \([^)]*\)/g)!.at(-1)! : ''));

it('the shade on a Canvas goes only where the name does', () => {
  const moves = new Set(inside(css('FullScreen'), '.middle.quiet .above'));
  expect(moves.size).toBe(1);
  expect(new Set(inside(css('FullCanvas'), '.room.quiet::before'))).toEqual(moves);
});

// (how dark it is was written on it under the name its soft foot had in the styles: in the middle it had no soft edges for a day)
it('what is written on the Canvas itself is no name its styles set', () => {
  const part = readFileSync(join(__dirname, '../src/parts/FullCanvas.svelte'), 'utf8');
  const written = [...part.matchAll(/style:(--[\w-]+)=/g)].map((m) => m[1]!);
  expect(written.length).toBeGreaterThan(0);
  for (const name of written) expect(css('FullCanvas')).not.toContain(`${name}:`);
});
