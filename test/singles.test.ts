// Settings → Record → Singles: a single on the turntable as a 45, only when asked for and only once Spotify has said how
// many songs it has.
import { render } from '@testing-library/svelte';
import { createPlayer } from '../src/lib/player.svelte';
import { loadSettings, setSingles45 } from '../src/lib/settings.svelte';
import NowPlayingDeck from '../src/parts/NowPlayingDeck.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const record = (uri: string, count: number) => {
  const songs = Array.from({ length: count }, (_, i) => ({ ...fakeTrack(`${uri} ${i}`), album: { name: uri, uri: `spotify:album:${uri}` }, disc: 1, n: i + 1 }));
  return { uri: `spotify:album:${uri}`, name: uri, artists: songs[0]!.artists, coverUrl: null, songs };
};

afterEach(() => setSingles45(false));

it.each([
  ['three songs, asked for', 3, true, '45'],
  ['three songs, not asked for', 3, false, 'lp'],
  ['four songs', 4, true, 'lp'],
])('%s: a %i-song record', async (_, count, on, size) => {
  setSingles45(on);
  const album = record('a', count);
  const spotify = createFakeSpotify({ albums: [album] });
  spotify.play(album.songs, album.uri, 0);
  render(NowPlayingDeck, { spotify, player: createPlayer(spotify) });
  await new Promise((r) => setTimeout(r, 20));
  expect(document.querySelector<HTMLElement>('.tt .vinyl')!.dataset.size).toBe(size);
  expect(document.querySelector<HTMLElement>('.slv')!.dataset.size).toBe(size);
  expect(!!document.querySelector('.puck')).toBe(size === '45');
});

it('is off until chosen, and remembered', () => {
  localStorage.clear();
  expect(loadSettings().singles45).toBe(false);
  setSingles45(true);
  expect(loadSettings().singles45).toBe(true);
});
