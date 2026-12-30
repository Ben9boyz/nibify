// Songs that go with a playlist, under its own (parts/Recommended.svelte); the pictures by an open album's artists
// (parts/Faces.svelte); T for the full-screen turntable; and what's opened keeping the playing record's colours.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import * as coverColours from '../src/lib/coverColours';
import { startFullScreen } from '../src/lib/fullscreen';
import { dressIn, startRoom } from '../src/lib/room.svelte';
import { suggestFor } from '../src/lib/suggest';
import { setOpenedOwn } from '../src/lib/settings.svelte';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { createSpicetifyAdapter } from '../src/spotify/spicetify';

const LIST = 'spotify:playlist:mine';
const more = Array.from({ length: 45 }, (_, i) => fakeTrack(`More ${i + 1}`, `spotify:album:m${i + 1}`));
const fake = (recommended: typeof more | 'fails' = more) =>
  createFakeSpotify({ start: '/accueil', recommended, playlists: [{ uri: LIST, name: 'Mood', songs: [fakeTrack('One'), fakeTrack('Two')] }] });
const box = () => screen.getByRole('region', { name: 'Recommended' });
const names = () => within(box()).queryAllByRole('button', { name: /^Play More/ }).map((b) => b.title.slice(5));

describe('Recommended', () => {
  it('ten at a time; Refresh gives others, and an added one goes up into the playlist', async () => {
    const spotify = fake();
    render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
    await waitFor(() => expect(names()).toHaveLength(10), { timeout: 2000 });
    const first = names();
    await fireEvent.click(within(box()).getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(names()).toHaveLength(10));
    expect(names().filter((n) => first.includes(n))).toEqual([]);
    await fireEvent.click(within(box()).getByRole('button', { name: 'Add More 11 to Mood' }));
    await waitFor(() => expect(spotify.playlistUris(LIST)).toContain(more[10]!.uri));
    await waitFor(() => expect(names()).not.toContain('More 11'));
    expect(names()).toHaveLength(10);
  });

  it('one press on a song’s cover plays it, and a double press on the rest of its row', async () => {
    const spotify = fake();
    const plays = vi.spyOn(spotify, 'playAlbum');
    render(AlbumDrop, { spotify, uri: LIST, onclose: () => {} });
    await waitFor(() => expect(names()).toHaveLength(10), { timeout: 2000 });
    const row = within(box()).getByRole('button', { name: 'Play More 3' });
    await fireEvent.click(row, { detail: 1 });
    expect(plays).not.toHaveBeenCalled();
    await fireEvent.click(row.parentElement!.querySelector('.pic')!, { detail: 1 });
    expect(plays).toHaveBeenLastCalledWith('spotify:album:m3', more[2]!.uri);
    await fireEvent.click(row, { detail: 2 });
    expect(plays).toHaveBeenCalledTimes(2);
  });

  it('a song’s album opens in nibify over the playlist, not on Spotify’s page', async () => {
    const spotify = fake();
    const onrecord = vi.fn();
    render(AlbumDrop, { spotify, uri: LIST, onclose: () => {}, onrecord });
    await waitFor(() => expect(names()).toHaveLength(10), { timeout: 2000 });
    await fireEvent.click(box().querySelector('.alb a')!);
    expect(onrecord.mock.lastCall![0]).toBe('spotify:album:m1');
    expect(spotify.location()).toBe('/accueil');
  });

  it('says so when Spotify does not answer, with a way to ask again; none under an album', async () => {
    const { unmount } = render(AlbumDrop, { spotify: fake('fails'), uri: LIST, onclose: () => {} });
    await waitFor(() => expect(within(box()).getByRole('button', { name: 'Try again' })).toBeTruthy(), { timeout: 2000 });
    unmount();
    const spotify = fake();
    const asked = vi.spyOn(spotify, 'recommended');
    spotify.play([fakeTrack('A', 'spotify:album:a')], null);
    render(AlbumDrop, { spotify, uri: 'spotify:album:a', onclose: () => {} });
    await new Promise((r) => setTimeout(r, 900));
    expect(asked).not.toHaveBeenCalled();
  });
});

it('an album’s artist has their picture beside the name: the one that came with it, or asked for', async () => {
  const album = (uri: string, artist: object) => ({ uri, name: 'Sun', artists: [artist as never], coverUrl: null, songs: [{ ...fakeTrack('A', uri), disc: 1, n: 1 }] });
  const spotify = createFakeSpotify({
    albums: [album('spotify:album:1', { name: 'Ann', uri: 'spotify:artist:ann', imageUrl: 'https://x/ann.jpg' }), album('spotify:album:2', { name: 'Bo', uri: 'spotify:artist:bo' })],
    artists: [{ uri: 'spotify:artist:bo', name: 'Bo', imageUrl: 'https://x/bo.jpg', monthlyListeners: null, bio: '' }],
  });
  const asked = vi.spyOn(spotify, 'artist');
  const face = () => document.querySelector('.by .faces img')?.getAttribute('src');
  const { unmount } = render(AlbumDrop, { spotify, uri: 'spotify:album:1', onclose: () => {} });
  await waitFor(() => expect(face()).toBe('https://x/ann.jpg'));
  expect(asked).not.toHaveBeenCalled();
  unmount();
  render(AlbumDrop, { spotify, uri: 'spotify:album:2', onclose: () => {} });
  await waitFor(() => expect(face()).toBe('https://x/bo.jpg'));
});

it('T opens the full-screen turntable and closes it; not where something is typed or under a menu', async () => {
  const spotify = createFakeSpotify();
  spotify.play([fakeTrack('A')], null);
  const stop = startFullScreen(spotify);
  const open = () => document.body.classList.contains('nib-full');
  document.body.insertAdjacentHTML('beforeend', '<input id="typed">');
  await fireEvent.keyDown(document.querySelector('#typed')!, { key: 't' });
  await fireEvent.keyDown(document.body, { key: 't', ctrlKey: true });
  expect(open()).toBe(false);
  document.body.insertAdjacentHTML('beforeend', '<div role="menu"></div>');
  await fireEvent.keyDown(document.body, { key: 't' });
  expect(open()).toBe(false);
  document.querySelector('[role="menu"]')!.remove();
  await fireEvent.keyDown(document.body, { key: 't' });
  expect(open()).toBe(true);
  await fireEvent.keyDown(document.body, { key: 't' });
  expect(open()).toBe(false);
  stop();
});

it('what is opened can stay in the playing record’s colours, and changes with it', async () => {
  const tones: Record<string, string> = { red: '#803030', blue: '#303080', green: '#308030' };
  const look = async (url: string) => ({ palette: null, tone: { main: tones[url]!, accent: '#ffffff', light: 0.3 }, blur: null }) as never;
  const read = vi.spyOn(coverColours, 'coverColours').mockImplementation(look);
  const spotify = createFakeSpotify();
  const stop = startRoom(spotify, { colours: look, hour: () => 13 });
  setOpenedOwn(false);
  const el = document.body.appendChild(document.createElement('div'));
  const room = () => el.style.getPropertyValue('--nib-room');
  spotify.play([{ ...fakeTrack('A', 'spotify:album:a'), coverUrl: 'red' }, { ...fakeTrack('B', 'spotify:album:b'), coverUrl: 'blue' }], null);
  await waitFor(() => expect(document.documentElement.style.getPropertyValue('--nib-room')).toBeTruthy());
  dressIn(el, 'spotify:album:g', 'green');
  await waitFor(() => expect(room()).toBeTruthy());
  const red = room();
  expect(red).toBe(document.documentElement.style.getPropertyValue('--nib-room'));
  spotify.next();
  await waitFor(() => expect(room()).not.toBe(red));
  setOpenedOwn(true);
  const blue = room();
  await waitFor(() => expect(room()).not.toBe(blue));
  stop();
  read.mockRestore();
});

it('a record suggested from a song: not one of yours, somebody else’s first, and another the next time', async () => {
  const other = (n: string, uri: string) => ({ ...fakeTrack(n, uri), artists: [{ name: n, uri: `spotify:artist:${n}` }], album: { name: `${n}’s`, uri } });
  const spotify = createFakeSpotify({ radio: [fakeTrack('Theirs', 'spotify:album:theirs'), other('Had', 'spotify:album:had'), other('Kim', 'spotify:album:kim'), other('Lou', 'spotify:album:lou')] });
  const next = () => suggestFor(spotify, fakeTrack('On', 'spotify:album:on'), new Set(['spotify:album:had']));
  expect(await next()).toMatchObject({ uri: 'spotify:album:kim', name: 'Kim’s', by: 'Kim' });
  expect(await next()).toMatchObject({ uri: 'spotify:album:lou' });
});

describe('asked of Spotify itself', () => {
  const list = (uris: string[]) => ({ items: uris.map((u) => ({ uri: u, name: u.slice(-2), artists: [], album: { name: 'L', uri: 'spotify:album:l' }, duration: { milliseconds: 1000 } })) });
  const begin = (answer: (url: string, init?: RequestInit) => unknown) => {
    vi.stubGlobal('Spicetify', {
      Platform: { AuthorizationAPI: { getState: () => ({ token: { accessToken: 't' } }) }, PlaylistAPI: { getContents: vi.fn(async () => list(['spotify:track:has', 'spotify:track:r1', 'spotify:track:r1', 'spotify:track:r2'])) } },
      CosmosAsync: { post: vi.fn(async () => Promise.reject(new Error('refused'))) },
    });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const json = answer(url, init);
      return { ok: !!json, status: json ? 200 : 403, json: async () => json };
    }));
    return createSpicetifyAdapter();
  };
  afterEach(() => vi.unstubAllGlobals());
  const has = [fakeTrack('has')];

  it('the service behind its own Recommended, with what it is not to give', async () => {
    let asked: any;
    const spotify = begin((url, init) => url.includes('playlistextender') && ((asked = JSON.parse(String(init!.body))), { recommendedTracks: [{ id: 'has', name: 'has' }, { id: 'n', name: 'New', artists: [{ id: 'a', name: 'Ann' }], album: { id: 'l', name: 'L', largeImageUrl: 'https://i.scdn.co/image/x' }, duration: 5 }] }));
    expect(await spotify.recommended('spotify:playlist:p', has, ['spotify:track:shown'], 10)).toEqual([
      { uri: 'spotify:track:n', name: 'New', artists: [{ name: 'Ann', uri: 'spotify:artist:a' }], album: { name: 'L', uri: 'spotify:album:l' }, durationMs: 5, coverUrl: 'https://i.scdn.co/image/x' },
    ]);
    expect(asked).toEqual({ playlistURI: 'spotify:playlist:p', trackSkipIDs: ['has', 'shown'], numResults: 10 });
  });

  it('refused, the radio of one of its songs; and refused that too, it says so', async () => {
    const spotify = begin((url) => url.includes('inspiredby-mix') && { mediaItems: [{ uri: 'spotify:playlist:radio' }] });
    expect((await spotify.recommended('spotify:playlist:p', has, [], 10)).map((t) => t.uri)).toEqual(['spotify:track:r1', 'spotify:track:r2']);
    expect(spotify.playedReport().recommended).toMatch(/asked: HTTP 403; asked by Cosmos: refused; a song’s radio: 2/);
    await expect(begin(() => null).recommended('spotify:playlist:p', has, [], 10)).rejects.toThrow();
  });
});
