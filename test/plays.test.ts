// The play counts beside the songs: the whole log is read once, and a new play is added to it. (With an imported
// history, reading it all again after every song took seconds.)
import { playCounts, setPlaysSource } from '../src/lib/plays';

const said = (detail: unknown[]) => dispatchEvent(new CustomEvent('accueil:stats', { detail }));

describe('play counts', () => {
  const log = [{ u: 'a' }, { u: 'a' }, { u: 'b' }, { u: 'b', s: true }];
  const read = vi.fn(async () => log);
  beforeEach(() => {
    read.mockClear();
    setPlaysSource(read);
  });

  it('counts plays, not skips', async () => {
    expect([...(await playCounts())]).toEqual([['a', 2], ['b', 1]]);
  });

  it('adds a new play without reading the log again', async () => {
    const before = await playCounts();
    said([{ u: 'b' }]);
    said([{ u: 'c', s: true }]);
    expect((await playCounts()).get('b')).toBe(2);
    expect((await playCounts()).has('c')).toBe(false);
    expect(before.get('b')).toBe(1);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads it all again after an import or a removal', async () => {
    await playCounts();
    said([]);
    await playCounts();
    expect(read).toHaveBeenCalledTimes(2);
  });
});
