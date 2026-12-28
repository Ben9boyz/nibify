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
    expect(read).toHaveBeenCalledWith(band.uri);
    await fireEvent.click(name);
    expect(spotify.location()).toBe('/accueil/discographie/sea');
    expect(onclose).toHaveBeenCalledWith(true);
    expect(document.querySelector('.nib-flight')).toBeNull();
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

it('the play button plays the record, then pauses and resumes it', async () => {
  const spotify = fake();
  render(AlbumDrop, { spotify, uri: URI, onclose: () => {} });
  await screen.findByText('Song 1');
  await fireEvent.click(screen.getByRole('button', { name: 'Play album' }));
  await fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  expect(spotify.nowPlaying().paused).toBe(true);
  await fireEvent.click(await screen.findByRole('button', { name: 'Resume' }));
  expect(spotify.nowPlaying().paused).toBe(false);
});

it('a long playlist opens with its first songs, and the rest follow, every one of them', async () => {
  render(AlbumDrop, { spotify: fake(95), uri: LIST, onclose: () => {} });
  await screen.findByText('Song 1');
  expect(document.querySelectorAll('.song').length).toBe(40);
  await waitFor(() => expect(document.querySelectorAll('.song').length).toBe(95), { timeout: 3000 });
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
