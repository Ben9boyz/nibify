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
  expect(new Set(inside(css('FullCanvas'), '.room.low::before'))).toEqual(moves);
});

it('a Canvas on the left stands there only where the turntable has left that side', () => {
  const column = new Set(inside(css('FullScreen'), '.stage.column'));
  expect(column.size).toBe(1);
  expect(new Set(inside(css('FullCanvas'), '.beside.aside {').filter(Boolean))).toEqual(column);
  expect(css('FullCanvas').match(/--at: 20\.4cqw/g)).toHaveLength(1);
});
