// Spotify's home and your tops, kept between visits (fetchHome, fetchSpotifyTops in the vendored accueil/index.js).
import { readFileSync } from 'node:fs';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const cut = (a: string, b: string) => code.slice(code.indexOf(a), code.indexOf(b, code.indexOf(a)));
const MIN = 60_000;
const make = (requestHome: unknown, Request: unknown): any =>
  new Function('requestHome', 'Spicetify', `const cache = {}, topCache = {}, CACHE_MS = ${5 * MIN}, NIB_SLOW = 20000, TOP_QUERY = {}, tr = (s) => s;
    ${cut('const NIB_HOME_MS', 'async function requestHome')} ${cut('function fetchSpotifyTops', 'function SpotifyTopRow')} return { fetchHome, fetchSpotifyTops };`)(requestHome, { GraphQL: { Definitions: {}, Request } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('after five minutes the old home shows at once, and the new one the next time', async () => {
  let n = 0;
  const ask = vi.fn(async () => (await new Promise((r) => setTimeout(r, 900)), [`home ${++n}`]));
  const { fetchHome } = make(ask, null);
  const first = fetchHome('');
  await vi.advanceTimersByTimeAsync(1000);
  expect(await first).toEqual(['home 1']);
  await vi.advanceTimersByTimeAsync(6 * MIN);
  expect(await fetchHome('')).toEqual(['home 1']);
  expect(await fetchHome('')).toEqual(['home 1']);
  expect(ask).toHaveBeenCalledTimes(2); // (one at a time)
  await vi.advanceTimersByTimeAsync(1000);
  expect(await fetchHome('')).toEqual(['home 2']);
  // (over an hour: waited for)
  await vi.advanceTimersByTimeAsync(61 * MIN);
  const later = fetchHome('');
  await vi.advanceTimersByTimeAsync(1000);
  expect(await later).toEqual(['home 3']);
});

it("a new home that's empty, or can't be read, leaves the old one, asked again later", async () => {
  const ask = vi.fn().mockResolvedValueOnce(['home']).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('no')).mockResolvedValue(['new']);
  const { fetchHome } = make(ask, null);
  for (const [wait, is] of [[0, 'home'], [6, 'home'], [1, 'home'], [1, 'home'], [1, 'new']] as const) {
    await vi.advanceTimersByTimeAsync(wait * MIN);
    expect(await fetchHome('')).toEqual([is]);
    await vi.advanceTimersByTimeAsync(10);
  }
});

it('your tops are kept, and asked again when no answer ever came', async () => {
  const answer = { data: { me: { topArtists: { items: [{ data: { uri: 'spotify:artist:a', profile: { name: 'A' } } }] } } } };
  const ask = vi.fn().mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(answer);
  const { fetchSpotifyTops } = make(null, ask);
  void fetchSpotifyTops('S');
  await vi.advanceTimersByTimeAsync(21_000);
  expect((await fetchSpotifyTops('S')).artists[0].name).toBe('A');
  await fetchSpotifyTops('S');
  expect(ask).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(61 * MIN);
  await fetchSpotifyTops('S');
  expect(ask).toHaveBeenCalledTimes(3);
  ask.mockRejectedValueOnce(new Error('no'));
  await expect(fetchSpotifyTops('L')).rejects.toThrow('no');
  await expect(fetchSpotifyTops('L')).resolves.toBeTruthy();
});
