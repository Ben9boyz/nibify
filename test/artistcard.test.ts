// The sidebar's "About the artist" (src/parts/ArtistCard.svelte): read once, and asked for again when it couldn't be.
import { fireEvent, render, screen } from '@testing-library/svelte';
import AboutArtist from '../src/parts/AboutArtist.svelte';
import ArtistCard from '../src/parts/ArtistCard.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

const info = (uri: string) => ({ uri, name: `Band ${uri.at(-1)}`, imageUrl: null, monthlyListeners: 5, bio: '' }) as any;
const A = 'spotify:artist:a';
const B = 'spotify:artist:b';
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("comes by itself when the first read failed, and isn't read again after", async () => {
  const spotify = createFakeSpotify();
  const artist = vi.spyOn(spotify, 'artist').mockRejectedValueOnce(new Error('offline')).mockImplementation(async (u) => info(u));
  const { rerender } = render(ArtistCard, { spotify, uri: A, onopen: () => {} });
  await vi.advanceTimersByTimeAsync(100);
  expect(screen.queryByText('Band a')).toBeNull();
  await vi.advanceTimersByTimeAsync(4000);
  expect(screen.getByText('Band a')).toBeTruthy();
  await rerender({ uri: B });
  await vi.advanceTimersByTimeAsync(10);
  await rerender({ uri: A });
  await vi.advanceTimersByTimeAsync(10);
  expect(screen.getByText('Band a')).toBeTruthy();
  expect(artist).toHaveBeenCalledTimes(3);
});

it('is asked for a few times at most, and not once another artist plays', async () => {
  const spotify = createFakeSpotify();
  const artist = vi.spyOn(spotify, 'artist').mockResolvedValue(null as any);
  const { rerender } = render(ArtistCard, { spotify, uri: A, onopen: () => {} });
  await vi.advanceTimersByTimeAsync(200000);
  expect(artist).toHaveBeenCalledTimes(4);
  await rerender({ uri: B });
  await vi.advanceTimersByTimeAsync(10);
  artist.mockImplementation(async (u) => info(u));
  await rerender({ uri: A });
  await vi.advanceTimersByTimeAsync(200000);
  expect(artist.mock.calls.map(([u]) => u.at(-1)).join('')).toBe('aaaaba');
});

it('is asked for at once when the network is back', async () => {
  const spotify = createFakeSpotify();
  const artist = vi.spyOn(spotify, 'artist').mockRejectedValue(new Error('offline'));
  render(ArtistCard, { spotify, uri: A, onopen: () => {} });
  await vi.advanceTimersByTimeAsync(200000);
  artist.mockImplementation(async (u) => info(u));
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(10);
  expect(screen.getByText('Band a')).toBeTruthy();
});

it('its pop-up: photos by the arrow keys, Tab stays in it, and closed the focus goes back', async () => {
  document.body.insertAdjacentHTML('beforeend', '<button id="opener">About</button>');
  const opener = document.getElementById('opener')!;
  opener.focus();
  const onclose = vi.fn();
  const { unmount } = render(AboutArtist, { info: { ...info(A), gallery: ['p1', 'p2', 'p3'] }, bio: 'Story', onclose, onopen: () => {} });
  const photo = () => document.querySelector('.photo img')!.getAttribute('src');
  const pop = screen.getByRole('dialog');
  expect(document.activeElement).toBe(pop);
  await fireEvent.keyDown(pop, { key: 'ArrowLeft' });
  expect(photo()).toBe('p3');
  await fireEvent.keyDown(pop, { key: 'ArrowRight' });
  expect(photo()).toBe('p1');
  expect(screen.getByText('1 / 3')).toBeTruthy();
  await fireEvent.keyDown(pop, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByText('Band a'));
  await fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
  await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(onclose).toHaveBeenCalledOnce();
  unmount();
  expect(document.activeElement).toBe(opener);
  opener.remove();
});
