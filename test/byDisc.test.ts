// Ported from nibify-old (test/byDisc.test.ts: byDisc and discHeadings), with nibify's songs.
import { byDisc, discHeadings } from '../src/lib/byDisc';
import { fakeTrack } from '../src/spotify/fake';

const t = (n: number, ms: number, disc = 1) => ({ ...fakeTrack(`Song ${n} ${disc}`, 'spotify:album:a', ms), n, disc });
const names = (discs: ReturnType<typeof byDisc>) => discs.map((d) => `${d.number}:${d.tracks.map((x) => x.n).join(',')}`);

describe('byDisc', () => {
  it('a one-disc album is one list of songs, never cut in two', () => {
    expect(names(byDisc([t(1, 180), t(2, 180), t(3, 180), t(4, 180), t(5, 180), t(6, 180)]))).toEqual(['1:1,2,3,4,5,6']);
  });
  it('an album with two discs is two lists, by the disc each song is on', () => {
    expect(names(byDisc([t(1, 100), t(2, 100), t(1, 100, 2), t(2, 100, 2), t(3, 100, 2)]))).toEqual(['1:1,2', '2:1,2,3']);
  });
  it('keeps album order even if the songs arrive shuffled', () => {
    expect(names(byDisc([t(2, 100, 2), t(2, 100), t(1, 100, 2), t(1, 100)]))).toEqual(['1:1,2', '2:1,2']);
  });
  it('keeps the real disc numbers (a disc Spotify left out is not renumbered)', () => {
    expect(byDisc([t(1, 100), t(1, 100, 3)]).map((d) => d.number)).toEqual([1, 3]);
  });
  it("adds up each disc's running time", () => {
    expect(byDisc([t(1, 100), t(2, 250), t(1, 50, 2)]).map((d) => d.ms)).toEqual([350, 50]);
  });
  it('nothing in, nothing out', () => {
    expect(byDisc([])).toEqual([]);
  });
});

describe('discHeadings', () => {
  it('only an album that truly has more than one disc gets "Disc 1", "Disc 2" headings', () => {
    expect(discHeadings(byDisc([t(1, 100), t(2, 100)]))).toBe(false);
    expect(discHeadings(byDisc([t(1, 100), t(1, 100, 2)]))).toBe(true);
    expect(discHeadings([])).toBe(false);
  });
});
