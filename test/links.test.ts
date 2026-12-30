// Settings → Home: nibify's Home or Spotify's, and links to records and artists leading into nibify with nibify's.
import { fireEvent, waitFor } from '@testing-library/svelte';
import { homeChanged, ownHome } from '../src/home';
import { openInNibify, recordIn, startLinks } from '../src/lib/links';
import { setAlbumOpens, setHome, setNibLinks } from '../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { startDrops } from '../src/twod/drop';

const ALBUM = { uri: 'spotify:album:x', name: 'Turned Over', artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }], coverUrl: 'cover:x', songs: [{ ...fakeTrack('Side B', 'spotify:album:x'), n: 1, disc: 1 }] };
const out = () => document.querySelector<HTMLElement>('.nib-pull:not(.leaving)');

describe('links', () => {
  let stops: (() => void)[] = [];
  let spotify: ReturnType<typeof createFakeSpotify>;
  beforeEach(() => {
    localStorage.clear();
    setHome('nibify');
    setNibLinks(true);
    setAlbumOpens('drop');
    document.body.innerHTML = `<div class="Root__main-view"><div class="row"><img src="cover:x"><a id="album" href="/album/x">Turned Over</a></div>
      <a id="artist" href="/artist/fakes">The Fakes</a><a id="show" href="/show/s">A podcast</a><div id="card">a card</div>
      <div role="menu"><a id="go" role="menuitem" href="/album/x">Go to album</a><button id="made">Create playlist</button></div></div>`;
    spotify = createFakeSpotify({ start: '/search', albums: [ALBUM] });
    stops = [startDrops(spotify), startLinks(spotify), ownHome(spotify)];
    // (what Spotify does with a link: its page)
    document.body.onclick = (e) => {
      const a = (e.target as Element).closest('a');
      if (a) spotify.spotifyOpens(a.getAttribute('href')!);
      e.preventDefault();
    };
  });
  afterEach(() => {
    stops.forEach((s) => s());
    document.body.onclick = null;
    document.body.innerHTML = '';
    document.body.className = '';
    setHome('nibify');
  });
  const press = (sel: string) => fireEvent.click(document.querySelector(sel)!);

  it('reads which record a link is to', () => {
    expect(recordIn('/album/x?highlight=spotify:track:1')).toBe('spotify:album:x');
    expect(recordIn('https://open.spotify.com/playlist/p1?si=2')).toBe('spotify:playlist:p1');
    expect(recordIn('spotify:artist:a')).toBe('spotify:artist:a');
    for (const no of ['/artist/a/discography/all', '/track/t', '/show/s', '/collection/tracks', 'https://example.com/album/x']) expect(recordIn(no)).toBeNull();
  });

  it('opens an album in the sleeve over the page you’re at, and an artist on nibify’s page', async () => {
    await press('#album');
    expect(out()).not.toBeNull();
    expect(spotify.location()).toBe('/search');
    await press('#artist');
    expect(spotify.location()).toBe('/accueil/discographie/fakes');
  });

  it('opens a song’s album where its name leads to a page of its own; that page when no one knows the album', async () => {
    spotify = createFakeSpotify({ start: '/search', albums: [ALBUM], catalog: [fakeTrack('Sideb', 'spotify:album:x')] });
    stops.forEach((s) => s());
    stops = [startDrops(spotify), startLinks(spotify), ownHome(spotify)];
    const id = fakeTrack('Sideb').uri.split(':')[2];
    document.querySelector('.Root__main-view')!.insertAdjacentHTML('beforeend', `<a id="song" href="/track/${id}">Side B</a><a id="lost" href="/track/nowhere">?</a>
`);
    await press('#lost');
    await waitFor(() => expect(spotify.location()).toBe('/track/nowhere'));
    expect(out()).toBeNull();
    await press('#song');
    await waitFor(() => expect(out()).not.toBeNull());
    setNibLinks(false);
    await press('#song');
    await waitFor(() => expect(spotify.location()).toBe(`/track/${id}`));
  });

  it('a song’s row tells its album by itself: Spotify isn’t asked', async () => {
    const asked = vi.spyOn(spotify, 'albumOfSong');
    document.querySelector('.Root__main-view')!.insertAdjacentHTML('beforeend', '<div role="row"><a id="inrow" href="/track/other">Side A</a><a href="/album/x">Turned Over</a></div>');
    await press('#inrow');
    expect(out()).not.toBeNull();
    expect(asked).not.toHaveBeenCalled();
  });

  it('catches the pages Spotify opens by itself after a press, a menu’s too, not one it just made or opens unasked', async () => {
    spotify.spotifyOpens('/album/x');
    expect(spotify.location()).toBe('/album/x');
    await press('#card');
    spotify.spotifyOpens('/artist/fakes');
    expect(spotify.location()).toBe('/accueil/discographie/fakes');
    await press('#go');
    expect(out()).not.toBeNull();
    await press('#made');
    spotify.spotifyOpens('/playlist/new');
    expect(spotify.location()).toBe('/playlist/new');
  });

  it('leaves the rest to Spotify, and everything when it’s off or Spotify’s Home is chosen', async () => {
    await press('#show');
    expect(spotify.location()).toBe('/show/s');
    setNibLinks(false);
    await press('#album');
    expect(spotify.location()).toBe('/album/x');
    setNibLinks(true);
    setHome('spotify');
    await press('#artist');
    expect(spotify.location()).toBe('/artist/fakes');
    expect(out()).toBeNull();
  });

  it('opens albums on Spotify’s page still when that’s how they open', () => {
    setAlbumOpens('pull');
    expect(openInNibify(spotify, 'spotify:album:x')).toBe(false);
    expect(openInNibify(spotify, 'spotify:artist:fakes')).toBe(true);
  });

  it('one opened over another: Back shows the other again, then goes; Forward the same way', async () => {
    // (a menu that's open has Back to itself)
    document.querySelector('[role="menu"]')!.remove();
    const title = () => document.querySelector('.nib-pull')?.getAttribute('aria-label') ?? null;
    const step = (way: -1 | 1) => (window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13' })), spotify.spotifySteps(way));
    const shows = (uri: string) => window.dispatchEvent(new CustomEvent('nibify:open-record', { cancelable: true, detail: { uri, from: null } }));
    shows('spotify:album:x');
    await vi.waitFor(() => expect(document.querySelector('.nib-pull.out')).not.toBeNull());
    const read = vi.spyOn(spotify, 'album');
    shows('spotify:album:y');
    await vi.waitFor(() => expect(read).toHaveBeenCalledWith('spotify:album:y'));
    const side = () => document.querySelector('.nib-pull-back:not(.leaving) h3')?.textContent;
    step(-1);
    await vi.waitFor(() => expect(side()).toBe('Turned Over'));
    step(-1);
    await vi.waitFor(() => expect(title()).toBeNull());
    step(1);
    await vi.waitFor(() => expect(title()).not.toBeNull());
    await vi.waitFor(() => expect(side()).toBe('Turned Over'));
    step(1);
    await vi.waitFor(() => expect(side()).not.toBe('Turned Over'));
    step(-1);
    await vi.waitFor(() => expect(side()).toBe('Turned Over'));
  });

  it('is there again on the way back from a page opened out of it', async () => {
    await press('#album');
    spotify.navigate('/show/s');
    await vi.waitFor(() => expect(out()).toBeNull());
    spotify.back();
    await vi.waitFor(() => expect(out()).not.toBeNull());
  });

  it('keeps Spotify’s Home when it’s chosen, nibify’s view a press away', () => {
    spotify.navigate('/');
    expect(spotify.location()).toBe('/accueil');
    setHome('spotify');
    homeChanged(spotify);
    expect(spotify.location()).toBe('/');
    expect(document.body.classList.contains('nib-spotify-home')).toBe(true);
    spotify.navigate('/accueil');
    expect(spotify.location()).toBe('/accueil');
    spotify.navigate('/');
    expect(spotify.location()).toBe('/');
    setHome('nibify');
    homeChanged(spotify);
    expect(spotify.location()).toBe('/accueil');
  });
});
