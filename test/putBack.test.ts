// Playlists moved into folders and put back where they were (src/lib/putBack.ts).
import { rememberPlaces, type Row, type Rootlist } from '../src/lib/putBack';

const list = (uri: string): Row => ({ uri, type: 'playlist' });
const folder = (uri: string, ...items: Row[]): Row => ({ uri, type: 'folder', items });
/** Spotify's library: after a folder is inside it, at its top; a refused move says nothing */
function library(items: Row[], { before = true } = {}) {
  const at = (rows: Row[], uri: string): [Row[], number] | null => {
    const i = rows.findIndex((r) => r.uri === uri);
    if (i >= 0) return [rows, i];
    for (const r of rows) {
      const f = r.items && at(r.items, uri);
      if (f) return f;
    }
    return null;
  };
  const R: Rootlist = {
    getContents: async () => structuredClone({ items }),
    move: async ([it], where) => {
      if ('before' in where && !before) return;
      const [rows, i] = at(items, it!.uri)!;
      const [row] = rows.splice(i, 1);
      if ('before' in where) {
        const [to, k] = at(items, where.before.uri)!;
        to.splice(k, 0, row!);
      } else if (where.after === 'end') items.push(row!);
      else {
        const [to, k] = at(items, where.after.uri)!;
        if (to[k]!.type === 'folder') to[k]!.items!.unshift(row!);
        else to.splice(k + 1, 0, row!);
      }
    },
  };
  const shown = (rows: Row[] = items): string => rows.map((r) => (r.items ? `${r.uri}(${shown(r.items)})` : r.uri)).join(' ');
  return { R, shown, tidy: async (...uris: string[]) => { for (const u of uris) await R.move([{ uri: u }], { after: { uri: 'NEW' } }); } };
}
const START = () => [list('a'), folder('F', list('b'), folder('G', list('c')), list('d')), list('e'), list('f'), folder('NEW')];
const WAS = 'a F(b G(c) d) e f NEW()';

it('all of them, wherever they came from: first, last, side by side, after a folder, deep in one', async () => {
  const l = library(START());
  const back = await rememberPlaces(l.R, ['f', 'a', 'd', 'c', 'b', 'e']);
  await l.tidy('f', 'a', 'd', 'c', 'b', 'e');
  expect(l.shown()).toBe('F(G()) NEW(e b c d a f)');
  await back();
  // (the last of its folder, after a folder in it: Spotify has no way to say that, so before that one)
  expect(l.shown()).toBe('a F(b d G(c)) e f NEW()');
});

it('one at a time, exactly', async () => {
  for (const u of ['a', 'b', 'c', 'e', 'f']) {
    const l = library(START());
    const back = await rememberPlaces(l.R, [u]);
    await l.tidy(u);
    await back();
    expect(l.shown()).toBe(WAS);
  }
});

it('in the right folder at least where Spotify takes no "before"', async () => {
  const l = library(START(), { before: false });
  const back = await rememberPlaces(l.R, ['a']);
  await l.tidy('a');
  await back();
  expect(l.shown()).toBe('F(b G(c) d) e a f NEW()');
});

it('says so when one could not be put back', async () => {
  const l = library(START());
  const back = await rememberPlaces(l.R, ['a']);
  await l.tidy('a');
  l.R.move = async () => {};
  await expect(back()).rejects.toThrow();
});
