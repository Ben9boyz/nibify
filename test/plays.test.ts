// The play counts beside the songs: the whole log is read once, and a new play is added to it. (With an imported
// history, reading it all again after every song took seconds.)
import { playCounts, playsOf, setPlaysSource } from '../src/lib/plays';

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

  it('of a record: all of them, and the song played most, if one leads', () => {
    const songs = [{ uri: 'a', name: 'A' }, { uri: 'b', name: 'B' }, { uri: 'a', name: 'A' }, { uri: 'c', name: 'C' }];
    expect(playsOf(songs, new Map([['a', 4], ['b', 1], ['x', 9]]))).toEqual({ all: 5, most: 'A', times: 4 });
    expect(playsOf(songs, new Map([['a', 2], ['b', 2]])).most).toBeNull();
    expect(playsOf(songs, new Map([['a', 2], ['b', 2], ['c', 3]])).most).toBe('C');
    expect(playsOf(songs, new Map())).toEqual({ all: 0, most: null, times: 0 });
  });
});
