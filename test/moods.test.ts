// How the 2D view decides the mood of an album or a playlist, and what a mood's ▶ plays (vendor accueil).
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
type Song = Record<string, number>;
const { moodsOf, moodShares, trackMoods, nibFairly, RANKED } = new Function(`
  ${cut('const MOODS =', 'const MOOD_KEY')}
  ${cut('const nibFold', 'const bySearch')}
  ${cut('const RANKED', 'async function buildMoodIndex')}
  ${cut('const MOST_SONGS', 'async function playMood')}
  return { moodsOf, moodShares, trackMoods, nibFairly, RANKED };`)() as any;

const song = (energy: number, valence: number, danceability: number, more: Song = {}): Song => ({ energy, valence, danceability, tempo: 90 + energy * 60, loudness: -20 + energy * 16, acousticness: 0.1, instrumentalness: 0, speechiness: 0.05, mode: 1, ...more });
// as Spotify measures well-known kinds of song
const KINDS: Record<string, Song> = {
  Dansant: song(0.72, 0.5, 0.88, { tempo: 124 }),
  Festif: song(0.88, 0.88, 0.7, { tempo: 130 }),
  Intense: song(0.96, 0.3, 0.38, { tempo: 150, acousticness: 0.001, mode: 0 }),
  'Feel good': song(0.55, 0.88, 0.6),
  Chill: song(0.38, 0.45, 0.62, { acousticness: 0.35 }),
  'Doux / Mélancolique': song(0.25, 0.12, 0.35, { acousticness: 0.55, mode: 0 }),
  Acoustique: song(0.28, 0.42, 0.45, { acousticness: 0.94 }),
  Concentration: song(0.25, 0.3, 0.4, { acousticness: 0.6, instrumentalness: 0.92 }),
};
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
const near = (s: Song): Song => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'mode' ? v : k === 'tempo' ? v + rnd() * 12 : k === 'loudness' ? v + rnd() * 2 : Math.min(1, Math.max(0, v + rnd() * 0.09))]));
const many = (kind: string, n = 40) => Array.from({ length: n }, () => near(KINDS[kind]!));

function library(parts: Record<string, number>) {
  const all = Object.entries(parts).flatMap(([k, n]) => many(k, n));
  const steps = Object.fromEntries(RANKED.map((k: string) => {
    const s = all.map((x) => x[k]!).sort((a, b) => a - b);
    return [k, Array.from({ length: 21 }, (_, i) => s[Math.round((i / 20) * (s.length - 1))])];
  }));
  return { steps, usual: moodShares(all, steps) };
}
const even = library(Object.fromEntries(Object.keys(KINDS).map((k) => [k, 60])));
const list = (name = 'Mix 4') => ({ uri: 'spotify:playlist:p', name });

describe('the mood of a record', () => {
  it.each(Object.keys(KINDS))('songs that are plainly %s make it so', (kind) => {
    expect(moodsOf(many(kind), even, list())[0]).toBe(kind);
  });

  it('holds in a library that is nearly all one kind', () => {
    for (const most of ['Chill', 'Intense', 'Festif']) {
      const idx = library({ ...Object.fromEntries(Object.keys(KINDS).map((k) => [k, 12])), [most]: 500 });
      const right = Object.keys(KINDS).filter((k) => moodsOf(many(k), idx, list())?.includes(k));
      expect(right.length, `${most}: ${right}`).toBeGreaterThanOrEqual(7);
    }
  });

  it("two kinds in one are both said; a bit of everything is varied; too few songs isn't guessed at", () => {
    expect(moodsOf([...many('Intense', 20), ...many('Acoustique', 20)], even, list()).sort()).toEqual(['Acoustique', 'Intense']);
    expect(moodsOf(Object.keys(KINDS).flatMap((k) => many(k, 6)), even, list())).toEqual(['Variée']);
    expect(moodsOf(many('Chill', 2), even, list())).toBeNull();
    expect(moodsOf(many('Chill', 1), even, { uri: 'spotify:album:single', name: '' })).toEqual(['Chill']);
  });

  // (loud guitars over the singing: Spotify measures that as nearly without a voice)
  const wall = () => near(song(0.9, 0.35, 0.33, { tempo: 130, acousticness: 0.01, instrumentalness: 0.75 }));
  const fusion = () => near(song(0.78, 0.7, 0.6, { tempo: 118, acousticness: 0.15, instrumentalness: 0.85 }));
  const score = () => near(song(0.22, 0.12, 0.25, { acousticness: 0.85, instrumentalness: 0.9 }));
  const battle = () => near(song(0.82, 0.25, 0.4, { acousticness: 0.1, instrumentalness: 0.88 }));
  const sung = () => near(song(0.42, 0.3, 0.42, { acousticness: 0.3, instrumentalness: 0.02 }));
  const of = (...parts: [() => Song, number][]) => parts.flatMap(([make, n]) => Array.from({ length: n }, make));
  const album = { uri: 'spotify:album:a', name: 'A' };
  const libraries = () => [even, ...['Chill', 'Intense', 'Feel good'].map((most) => library({ ...Object.fromEntries(Object.keys(KINDS).map((k) => [k, 6])), [most]: 500 }))];

  it('Focus is calm music without a voice: no heavy rock, fusion or battle music, however few its words', () => {
    for (const idx of libraries()) {
      expect(moodsOf(of([wall, 13]), idx, album)[0]).toBe('Intense');
      for (const loud of [of([wall, 13]), of([wall, 8], [sung, 5]), of([fusion, 9]), of([battle, 12], [score, 6]), of([score, 4], [sung, 6])]) expect(moodsOf(loud, idx, album)).not.toContain('Concentration');
      // (nor Chill, however much louder the rest of your library is)
      for (const loud of [wall, fusion, battle]) expect(moodsOf(of([loud, 12]), idx, album)).not.toContain('Chill');
      expect(moodsOf(of([score, 14], [battle, 3]), idx, album)).toContain('Concentration');
    }
  });

  it("a hair's difference in a song hardly moves it", () => {
    const a = trackMoods(song(0.6, 0.5, 0.6), even.steps);
    const b = trackMoods(song(0.61, 0.51, 0.61), even.steps);
    for (const k of Object.keys(a)) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.06);
  });

  it("a playlist's name tips it, but doesn't overrule its songs", () => {
    expect(moodsOf([...many('Chill', 20), ...many('Doux / Mélancolique', 20)], even, list('Sad songs'))[0]).toBe('Doux / Mélancolique');
    expect(moodsOf(many('Intense'), even, list('Not a study list'))[0]).toBe('Intense');
  });
});

it("a mood's ▶ takes from everything in it, each its share, no song twice", () => {
  const big = Array.from({ length: 3000 }, (_, i) => `big${i}`);
  const small = Array.from({ length: 10 }, (_, i) => `small${i}`);
  const got = nibFairly([big, small, ['small1', 'x']]) as string[];
  expect(got.length).toBe(1000);
  expect(new Set(got).size).toBe(1000);
  for (const s of [...small, 'x']) expect(got).toContain(s);
});

it('keeps of each song all that the moods are decided by', () => {
  const kept = new Function(`${cut('const NIB_FEATURES', 'async function audioFeatures')} return NIB_FEATURES;`)() as string[];
  const deciding = cut('const RANKED', 'async function buildMoodIndex');
  const used = [...deciding.matchAll(/\bx\.([a-z_]+)/g), ...deciding.matchAll(/mix\("([a-z_]+)"\)/g), ...deciding.matchAll(/rank\("([a-z_]+)"\)/g)].map((m) => m[1]!);
  expect(used.length).toBeGreaterThan(5);
  expect([...new Set([...used, ...RANKED])].filter((k) => !kept.includes(k))).toEqual([]);
});
