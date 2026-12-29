// What the full-screen bar of the record fills in on Shuffle: the songs heard, not all those before the one playing.
import { render } from '@testing-library/svelte';
import { HEARD_MS, startHeard } from '../src/lib/heard.svelte';
import FullScreen from '../src/parts/FullScreen.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const uri = 'spotify:album:sun';
const record = ['One', 'Two', 'Three', 'Four', 'Five'].map((n) => fakeTrack(n, uri, 100_000));
const songs = record.map((t, i) => ({ ...t, disc: 1, n: i + 1 }));
const bars = () => [...document.querySelectorAll<HTMLElement>('.segs button')].map((b) => b.style.getPropertyValue('--p'));

it('fills the songs heard on Shuffle, not one skipped past; in order, every song before it', async () => {
  const spotify = createFakeSpotify({ albums: [{ uri, name: 'Sun', artists: [], coverUrl: null, songs }] });
  await spotify.setShuffle(true);
  spotify.play([record[3]!, record[1]!, record[4]!, record[0]!], uri);
  const stop = startHeard(spotify);
  const clock = vi.spyOn(Date, 'now');
  const real = Date.now();
  clock.mockReturnValue(real + HEARD_MS + 1);
  spotify.next();
  spotify.next();
  clock.mockRestore();
  render(FullScreen, { spotify, onclose: () => {}, tickMs: 10 } as never);
  await vi.waitFor(() => expect(bars()).toEqual(['0%', '0%', '0%', '100%', '0%']));
  await spotify.setShuffle(false);
  await vi.waitFor(() => expect(bars()).toEqual(['100%', '100%', '100%', '100%', '0%']));
  stop();
});
