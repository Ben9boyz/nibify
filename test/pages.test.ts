// The 2D view's own lists read page by page (nibAllPages in the vendored accueil/index.js), and a song that's in a
// playlist twice; and a playlist opened again.
import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const start = code.indexOf('const NIB_PAGE');
const { nibAllPages } = new Function(`${code.slice(start, code.indexOf('async function fetchPlaylists', start))} return { nibAllPages };`)() as any;

const library = (n: number) => Array.from({ length: n }, (_, i) => ({ uri: `u${i}` }));
function reader(all: { uri: string }[], most = 200) {
  const r = { asked: [] as number[], together: 0, now: 0 };
  return Object.assign(r, {
    read: async (offset: number, limit: number) => {
      r.asked.push(offset);
      r.together = Math.max(r.together, ++r.now);
      await new Promise((done) => setTimeout(done, offset === 200 ? 5 : 1));
      r.now--;
      return { items: all.slice(offset, offset + Math.min(limit, most)), totalLength: all.length };
    },
  });
}

it.each([0, 3, 200, 201, 950])('all %i are read, in order', async (n) => {
  const r = reader(library(n));
  expect(await nibAllPages(r.read)).toEqual(library(n));
  expect(r.asked.length).toBe(Math.max(1, Math.ceil(n / 200)));
});

it('the pages after the first are read at once; ones Spotify makes shorter still give all', async () => {
  const r = reader(library(950));
  await nibAllPages(r.read);
  expect(r.together).toBe(4);
  expect(await nibAllPages(reader(library(950), 50).read)).toEqual(library(950));
});

it('one in two pages (it moved as they were read) is there once', async () => {
  const all = library(300);
  all[250] = all[10]!;
  expect((await nibAllPages(reader(all).read)).length).toBe(299);
});

it('a page that fails fails the whole, to be asked again', async () => {
  const r = reader(library(950));
  await expect(nibAllPages((o: number, l: number) => (o === 400 ? Promise.reject(new Error('no')) : r.read(o, l)))).rejects.toThrow('no');
});

it('a song twice in a playlist plays from the one pressed', async () => {
  const LIST = 'spotify:playlist:twice';
  const a = fakeTrack('Again', 'spotify:album:x');
  const b = fakeTrack('Between', 'spotify:album:x');
  const spotify = createFakeSpotify({ playlists: [{ uri: LIST, name: 'Twice', songs: [a, b, a, b] }] } as any);
  const played = vi.spyOn(spotify, 'playAlbum');
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  const rows = await screen.findAllByTitle('Play from Again');
  expect(rows).toHaveLength(2);
  await fireEvent.click(rows[1]!);
  expect(played).toHaveBeenLastCalledWith(LIST, a.uri, 1);
  await fireEvent.click(rows[0]!);
  expect(played).toHaveBeenLastCalledWith(LIST, a.uri);
});

it('a middle click on a name opens no window', async () => {
  const LIST = 'spotify:playlist:mid';
  const spotify = createFakeSpotify({ playlists: [{ uri: LIST, name: 'Mid', songs: [fakeTrack('Song', 'spotify:album:x')] }] } as any);
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  const name = await screen.findByRole('link', { name: 'Song' });
  // (false: what the browser does by itself was stopped)
  expect(name.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }))).toBe(false);
  expect(name.dispatchEvent(new MouseEvent('auxclick', { button: 2, bubbles: true, cancelable: true }))).toBe(true);
});

it('a playlist opened again shows its songs at once, then what came since, glowing', async () => {
  const LIST = 'spotify:playlist:again';
  const [a, b] = [fakeTrack('Old', 'spotify:album:x'), fakeTrack('Fresh', 'spotify:album:x')];
  const spotify = createFakeSpotify({ catalog: [a, b], playlists: [{ uri: LIST, name: 'Again', songs: [a] }] } as any);
  const first = render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await screen.findByTitle('Play from Old');
  first.unmount();
  await spotify.addToPlaylist(LIST, [b.uri]);
  const later = Date.now() + 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(later);
  const real = spotify.playlist.bind(spotify);
  const read = vi.spyOn(spotify, 'playlist').mockImplementation(async (uri) => (await new Promise((r) => setTimeout(r, 300)), real(uri)));
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.getByTitle('Play from Old')).toBeTruthy();
  expect(read).not.toHaveBeenCalled(); // (not while it opens)
  const fresh = await waitFor(() => screen.getByTitle('Play from Fresh'), { timeout: 2500 });
  expect(fresh.classList.contains('new')).toBe(true);
  expect(screen.getByTitle('Play from Old').classList.contains('new')).toBe(false);
  expect(read).toHaveBeenCalledTimes(1);
  vi.restoreAllMocks();
});

describe('covers in batches (useNibBatches)', () => {
  const from = code.indexOf('const NIB_BATCH');
  // (React's hooks, as much as it takes: what it gives at first, and after each wait)
  const drawn = (items: unknown[], place?: { top: number }) => {
    if (place) sessionStorage.setItem('place', JSON.stringify(place));
    const kept: any[] = [];
    let at = 0;
    let wait: (() => void) | null = null;
    const useState = (first: any) => {
      const i = at++;
      if (!(i in kept)) kept[i] = typeof first === 'function' ? first() : first;
      return [kept[i], (v: any) => void (kept[i] = v)];
    };
    const run = new Function('useState', 'useEffect', 'setTimeout', 'NIB_PLACE', `${code.slice(from, code.indexOf('function Grid(', from))} return useNibBatches;`)(
      useState, (f: () => void) => f(), (f: () => void) => void (wait = f), 'place') as (items: unknown[]) => unknown[];
    const seen: number[] = [];
    do {
      const go = wait as (() => void) | null;
      wait = null;
      go?.();
      at = 0;
      seen.push(run(items).length);
    } while (wait);
    sessionStorage.clear();
    return seen;
  };
  const list = (n: number) => Array.from({ length: n }, (_, i) => i);

  it('a big library first shows those in sight; an ordinary one all of them', () => {
    expect(drawn(list(88))).toEqual([88]);
    expect(drawn(list(600))).toEqual([120, 240, 360, 480, 600]);
  });
  it('coming back to somewhere far down, all are there at once', () => {
    expect(drawn(list(600), { top: 3000 })).toEqual([600]);
    // (a little way down: enough to reach there)
    expect(drawn(list(600), { top: 40 })[0]).toBe(240);
  });
});
