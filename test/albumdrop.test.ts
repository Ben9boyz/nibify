// The drop-down and nibify's own sleeve (src/parts/AlbumDrop.svelte): where its names lead, its play button, and how a
// long playlist is put in, and follows what's added to it; and what's read ahead for it (src/lib/records.ts, src/lib/discography.ts).
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { discographyOf } from '../src/lib/discography';
import { readRecord } from '../src/lib/records';
import { startDrops } from '../src/twod/drop';
import { frames } from '../src/twod/pull';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const URI = 'spotify:album:x';
const LIST = 'spotify:playlist:p';
const band = { name: 'Sea Band', uri: 'spotify:artist:sea' };
const song = (n: number) => ({ ...fakeTrack(`Song ${n}`, URI), artists: [band], n, disc: 1 });
const ALBUM = { uri: URI, name: 'Harbour', artists: [band], coverUrl: 'cover:x', songs: [song(1), song(2)] };
const fake = (n = 3) => createFakeSpotify({ start: '/accueil', albums: [ALBUM], playlists: [{ uri: LIST, name: 'Mood', songs: Array.from({ length: n }, (_, i) => song(i + 1)) }] });

describe('an artist named in the drop-down', () => {
  it('leads to their full discography, read ahead as the name is pointed at, with nothing flying', async () => {
    const spotify = fake();
    const onclose = vi.fn();
    const read = vi.spyOn(spotify, 'discography');
    render(AlbumDrop, { spotify, uri: URI, onclose });
    const name = await screen.findByRole('link', { name: 'Sea Band' });
    expect(name.getAttribute('href')).toBe('/accueil/discographie/sea');
    await fireEvent.pointerEnter(name);
    await waitFor(() => expect(read).toHaveBeenCalledWith(band.uri));
    await fireEvent.click(name);
    expect(spotify.location()).toBe('/accueil/discographie/sea');
    expect(onclose).toHaveBeenCalledWith(true);
    expect(document.querySelector('.nib-flight')).toBeNull();
  });

  it('artists sliding by under a still pointer as the songs scroll are not read, nor one only passed over', async () => {
    const spotify = fake(3);
    const read = vi.spyOn(spotify, 'discography');
    render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
    const names = await screen.findAllByRole('link', { name: 'Sea Band' });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (const name of names) {
      await fireEvent.pointerEnter(name);
      for (let i = 0; i < 3; i++) {
        document.body.dispatchEvent(new Event('scroll'));
        await wait(40);
      }
      await fireEvent.pointerLeave(name);
    }
    await wait(300);
    expect(read).not.toHaveBeenCalled();
  });

  it('does so in a playlist too, while a song still opens its own page', async () => {
    const spotify = fake(1);
    render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
    expect((await screen.findByRole('link', { name: 'Sea Band' })).getAttribute('href')).toBe('/accueil/discographie/sea');
    expect(screen.getByRole('link', { name: 'Song 1' }).getAttribute('href')).toMatch(/^\/track\//);
  });

  it('is only for artists', () => {
    expect(discographyOf('spotify:user:me')).toBeNull();
    expect(discographyOf('spotify:album:x')).toBeNull();
  });
});

it('Play plays the record from its start each time; paused in it, Continue goes on with its song', async () => {
  const spotify = fake();
  render(AlbumDrop, { spotify, uri: URI, onclose: () => {} });
  await screen.findByText('Song 1');
  await fireEvent.click(screen.getByRole('button', { name: 'Play album' }));
  await fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  expect(spotify.nowPlaying().paused).toBe(true);
  await fireEvent.click(await screen.findByRole('button', { name: 'Continue: Song 1' }));
  expect(spotify.nowPlaying().paused).toBe(false);
  // (the last thing played, as after a restart: loaded, and paused in the middle)
  await fireEvent.click(screen.getByTitle('Play from Song 2'));
  await waitFor(() => expect(document.querySelector('[aria-current="true"]')?.textContent).toContain('Song 2'));
  await fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  await screen.findByRole('button', { name: 'Continue: Song 2' });
  await fireEvent.click(screen.getByRole('button', { name: 'Play album' }));
  await waitFor(() => expect(spotify.nowPlaying()).toMatchObject({ paused: false, track: { uri: song(1).uri } }));
  // with shuffle on, in any order
  await spotify.setShuffle(true);
  await fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  const shuffled = vi.spyOn(spotify, 'playShuffled');
  await screen.findByRole('button', { name: 'Continue: Song 1' });
  await fireEvent.click(screen.getByRole('button', { name: 'Play album' }));
  expect(shuffled).toHaveBeenCalledWith(URI, { asSpotify: true });
});

it('Ctrl+F brings a field in an album that fills the view, and leaves only what is looked for', async () => {
  render(AlbumDrop, { spotify: fake(), uri: URI, variant: 'sleeve', onclose: () => {} });
  await screen.findByText('Song 1');
  expect(screen.queryByRole('textbox')).toBeNull();
  // (a window Spotify leaves in the page, hidden, doesn't count)
  document.body.insertAdjacentHTML('beforeend', '<div id="old" aria-hidden="true"><div role="dialog" aria-modal="true"></div></div>');
  await fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true });
  document.querySelector('#old')!.remove();
  const field = await screen.findByRole('textbox', { name: /Find a song/ });
  await waitFor(() => expect(document.activeElement).toBe(field));
  await fireEvent.input(field, { target: { value: 'song 2' } });
  expect(screen.queryByText('Song 1')).toBeNull();
  expect(screen.queryByText('Song 2')).not.toBeNull();
  await fireEvent.input(field, { target: { value: 'zzz' } });
  expect(screen.getByRole('status').textContent).toContain('Nothing in here');
});

it('of a long playlist only the songs near where you are are there, as you scroll through all of them', async () => {
  render(AlbumDrop, { spotify: fake(400), uri: LIST, onclose: () => {} });
  await screen.findByText('Song 1');
  const songs = () => [...document.querySelectorAll('.rows .nm')].map((e) => Number(e.textContent!.slice(5)));
  const list = document.querySelector('.table')!;
  // (as it opens, what a window can show; the spare ones once it has settled)
  expect(songs()).toHaveLength(Math.ceil(innerHeight / 56));
  await waitFor(() => expect(songs()).toHaveLength(Math.ceil(innerHeight / 56) + 29), { timeout: 3000 });
  const few = songs().length;
  for (const at of [100, 390, 0]) {
    list.scrollTop = at * 56;
    await fireEvent.scroll(list);
    const here = songs();
    expect(here.length).toBe(few);
    for (let n = at + 1; n <= Math.min(400, at + 14); n++) expect(here).toContain(n); // (all in sight)
    expect(here).toEqual(here.map((_, i) => here[0]! + i));
    // (each in its own place, in a list as tall as all of them)
    expect(document.querySelector<HTMLElement>('.rows')!.style.paddingTop).toBe(`${(here[0]! - 1) * 56}px`);
    expect(document.querySelector<HTMLElement>('.rows')!.style.minHeight).toBe(`${400 * 56}px`);
  }
});

it('a search in a long playlist looks through every song, wherever you were in it', async () => {
  render(AlbumDrop, { spotify: fake(400), uri: LIST, onclose: () => {} });
  await screen.findByText('Song 1');
  const list = document.querySelector('.table')!;
  list.scrollTop = 300 * 56;
  await fireEvent.scroll(list);
  await fireEvent.input(screen.getByRole('textbox', { name: /Find a song/ }), { target: { value: 'song 39' } });
  expect([...document.querySelectorAll('.rows .nm')].map((e) => e.textContent)).toEqual(['Song 39', 'Song 139', 'Song 239', 'Song 339', ...Array.from({ length: 10 }, (_, i) => `Song ${390 + i}`)]);
});

describe('a record read ahead', () => {
  it('is read once, and again after it failed', async () => {
    const spotify = fake();
    const album = vi.spyOn(spotify, 'album');
    await Promise.all([readRecord(spotify, URI), readRecord(spotify, URI)]);
    expect(album).toHaveBeenCalledTimes(1);
    album.mockRejectedValueOnce(new Error('no'));
    await expect(readRecord(spotify, 'spotify:album:gone')).rejects.toThrow();
    await readRecord(spotify, 'spotify:album:gone').catch(() => {});
    expect(album).toHaveBeenCalledTimes(3);
  });

  it("is read as its card is pointed at for a moment, not as the pointer passes over", async () => {
    document.body.innerHTML = `<div class="acc-grid"><div class="acc-card" data-uri="${URI}"></div><div class="acc-card" data-uri="spotify:album:y"></div></div>`;
    const spotify = fake();
    const album = vi.spyOn(spotify, 'album');
    const stop = startDrops(spotify);
    const [x, y] = document.querySelectorAll('.acc-card');
    await fireEvent.pointerOver(y!);
    await fireEvent.pointerOut(y!);
    await fireEvent.pointerOver(x!);
    await waitFor(() => expect(album).toHaveBeenCalled());
    expect(album.mock.calls).toEqual([[URI]]);
    stop();
  });

  it('covers that slide by under a still pointer are not read: the one it rests on is, once the page has stopped', async () => {
    document.body.innerHTML = `<div class="acc-grid"><div class="acc-card" data-uri="spotify:album:y"></div><div class="acc-card" data-uri="${URI}"></div></div>`;
    const spotify = fake();
    const album = vi.spyOn(spotify, 'album');
    const stop = startDrops(spotify);
    const [y, x] = document.querySelectorAll('.acc-card');
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (const card of [y!, x!]) {
      await fireEvent.pointerOver(card);
      // (a slow computer: longer over each than a cover pointed at needs)
      for (let i = 0; i < 4; i++) {
        document.querySelector('.acc-grid')!.dispatchEvent(new Event('scroll'));
        await wait(40);
      }
      expect(album).not.toHaveBeenCalled();
    }
    await waitFor(() => expect(album).toHaveBeenCalled());
    expect(album.mock.calls).toEqual([[URI]]);
    stop();
  });
});

it("nibify's sleeve only moves, scales and turns on its way: nothing in it is laid out again", () => {
  const steps = frames({ left: 40, top: 300, width: 160, height: 160 }, { left: 12, top: 76, width: 876, height: 676 });
  for (const s of steps) expect(Object.keys(s).filter((k) => !['transform', 'offset', 'easing'].includes(k))).toEqual([]);
  // from exactly over its slot (its cover, a square as tall as the box, the slot's size)
  expect(steps[0]!.transform).toBe(`translate(-330px, -34px) perspective(1800px) rotateY(0deg) scale(${160 / 676})`);
  expect(steps[2]!.transform).toContain('rotateY(180deg) scale(1)');
});

it('an open playlist takes a song added to it at once, marked a moment, and one taken out', async () => {
  const spotify = fake(3);
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await screen.findByText('Song 3');
  await spotify.addToPlaylist('spotify:playlist:road', ['spotify:track:song-9']);
  await spotify.addToPlaylist(LIST, ['spotify:track:new-one']);
  const row = (await screen.findByText('new-one')).closest('.song')!;
  expect(row.classList.contains('new')).toBe(true);
  expect(document.querySelectorAll('.song').length).toBe(4);
  expect(document.querySelectorAll('.song.new').length).toBe(1);
});

it("the record's name opens its page", async () => {
  const spotify = fake();
  const onclose = vi.fn();
  render(AlbumDrop, { spotify, uri: URI, onclose });
  await screen.findByText('Song 1');
  expect(screen.queryByRole('button', { name: /page/ })).toBeNull();
  const name = screen.getByRole('link', { name: 'Harbour' });
  expect(name.getAttribute('href')).toBe('/album/x');
  await fireEvent.click(name);
  expect(onclose).toHaveBeenCalledWith(true);
  await waitFor(() => expect(spotify.location()).toBe('/album/x'));
});

it("one that couldn't be read can be tried again, and is by itself once the network is back", async () => {
  const spotify = fake();
  const read = vi.spyOn(spotify, 'playlist').mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  await screen.findByRole('button', { name: 'Try again' });
  await fireEvent(window, new Event('online'));
  await screen.findByText('Song 1');
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

it('an empty playlist says so, with nothing to play', async () => {
  render(AlbumDrop, { spotify: fake(0), uri: LIST, onclose: () => {} });
  await screen.findByText('No songs in here yet.');
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Play playlist' }).disabled).toBe(true);
});

it('Ctrl+F finds a song in it, Enter plays the first found, and the arrow keys go from song to song', async () => {
  const spotify = fake(30);
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await screen.findByText('Song 1');
  await fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true });
  const field = screen.getByRole<HTMLInputElement>('textbox');
  expect(document.activeElement).toBe(field);
  await fireEvent.keyDown(field, { key: 'ArrowDown' });
  const on = () => (document.activeElement as HTMLElement).title;
  expect(on()).toBe('Play from Song 1');
  await fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect(on()).toBe('Play from Song 2');
  await fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
  await fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
  expect(document.activeElement).toBe(field);
  const play = vi.spyOn(spotify, 'playAlbum');
  await fireEvent.input(field, { target: { value: 'song 27' } });
  await fireEvent.keyDown(field, { key: 'Enter' });
  expect(play).toHaveBeenCalledWith(LIST, song(27).uri);
});

it('an open playlist read again twice at once ends on the newer answer, whichever comes last', async () => {
  const spotify = fake();
  render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
  await screen.findByText('Song 3');
  const real = await spotify.playlist(LIST);
  const answers: ((n: number) => void)[] = [];
  vi.spyOn(spotify, 'playlist').mockImplementation(() => new Promise((r) => answers.push((n) => r({ ...real, songs: [...real.songs, ...Array.from({ length: n }, (_, i) => song(4 + i))] }))));
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(answers).toHaveLength(2));
  answers[1]!(2);
  await screen.findByText('Song 5');
  answers[0]!(1);
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByText('Song 5')).not.toBeNull();
});
