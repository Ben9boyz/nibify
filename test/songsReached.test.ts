// Every song of an open album can be got to: the box that scrolls has no columns of its own. With them, what didn't fit in its
// height went on in more columns past its side, and at 1600 x 900 a record of 30 lost 8 (src/parts/AlbumDrop.svelte).
import { readFileSync } from 'node:fs';

it('the columns are the record’s, not the scrolling box’s', () => {
  const css = readFileSync('src/parts/AlbumDrop.svelte', 'utf8').split('<style>')[1]!.replace(/\/\*[\s\S]*?\*\//g, '');
  const withColumns = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /(^|[\s;])columns:/.test(body!)).map(([, name]) => name!.trim());
  expect(withColumns.length).toBeGreaterThan(1);
  expect(withColumns.filter((name) => !/\.disc$/.test(name))).toEqual([]);
});
