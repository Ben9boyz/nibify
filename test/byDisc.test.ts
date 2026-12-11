// Ported from nibify-old (test/byDisc.test.ts: byDisc, discHeadings, whereOnRecord, needleAt), with nibify's songs.
import { byDisc, discHeadings, needleAt, whereOnRecord } from '../src/lib/byDisc';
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

describe('whereOnRecord', () => {
  describe('one disc', () => {
    const album = [t(1, 100_000), t(2, 200_000), t(3, 100_000), t(4, 100_000)];
    const discs = byDisc(album);

    it("finds the song's place on the record and what is left of it", () => {
      const w = whereOnRecord(discs, album[1]!.uri, 50_000)!;
      expect([w.disc.number, w.discs, w.index, w.count]).toEqual([1, 1, 1, 4]);
      // 150 s left of song 2, then songs 3–4 (200 s)
      expect(w.leftMs).toBe(350_000);
    });
    it('fills the bar: songs done are full, the playing one in part, the rest empty', () => {
      const w = whereOnRecord(discs, album[1]!.uri, 50_000)!;
      expect(w.segments.map((s) => s.fill)).toEqual([1, 0.25, 0, 0]);
      expect(w.segments.map((s) => s.share)).toEqual([0.2, 0.4, 0.2, 0.2]);
    });
    it('knows nothing about a song that is not on the record', () => {
      expect(whereOnRecord(discs, 'spotify:track:elsewhere', 0)).toBeNull();
    });
  });

  describe('two discs: each is a record of its own', () => {
    const album = [t(1, 100_000), t(2, 100_000), t(1, 200_000, 2), t(2, 200_000, 2)];
    const discs = byDisc(album);
    it("places a song on its own disc, counting only that disc's songs", () => {
      const w = whereOnRecord(discs, album[2]!.uri, 50_000)!;
      expect([w.disc.number, w.discs, w.index, w.count]).toEqual([2, 2, 0, 2]);
    });
    it('what is left is left on this record, not on the next disc', () => {
      expect(whereOnRecord(discs, album[0]!.uri, 0)!.leftMs).toBe(200_000);
      expect(whereOnRecord(discs, album[3]!.uri, 50_000)!.leftMs).toBe(150_000);
    });
  });
});

describe('needleAt', () => {
  it('starts at the edge and reaches the centre as the record plays to its end', () => {
    const album = [t(1, 100_000), t(2, 300_000)];
    const discs = byDisc(album);
    expect(needleAt(whereOnRecord(discs, album[0]!.uri, 0)!)).toBe(0);
    expect(needleAt(whereOnRecord(discs, album[0]!.uri, 100_000)!)).toBe(0.25);
    expect(needleAt(whereOnRecord(discs, album[1]!.uri, 150_000)!)).toBe(0.625);
    expect(needleAt(whereOnRecord(discs, album[1]!.uri, 300_000)!)).toBe(1);
  });
  it('on a double album it crosses each disc on its own: back at the edge when disc 2 starts', () => {
    const album = [t(1, 100_000), t(2, 100_000), t(1, 100_000, 2), t(2, 100_000, 2)];
    const discs = byDisc(album);
    expect(needleAt(whereOnRecord(discs, album[1]!.uri, 100_000)!)).toBe(1);
    expect(needleAt(whereOnRecord(discs, album[2]!.uri, 0)!)).toBe(0);
  });
  it('a record with no running time keeps the needle at the edge', () => {
    const album = [t(1, 0)];
    expect(needleAt(whereOnRecord(byDisc(album), album[0]!.uri, 0)!)).toBe(0);
  });
});
