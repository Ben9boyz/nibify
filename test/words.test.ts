// The words that couldn't be asked for (src/parts/Words.svelte): not a dead end for the rest of the song.
import { fireEvent, render, screen } from '@testing-library/svelte';
import Words from '../src/parts/Words.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const track = fakeTrack('Harbour', 'spotify:album:x');
const LYRICS = { synced: true, provider: 'M', lines: [{ ms: 0, text: 'Here comes the light' }] };
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const begin = () => {
  const spotify = createFakeSpotify();
  const asked = vi.spyOn(spotify, 'lyrics').mockRejectedValue(new Error('500'));
  render(Words, { spotify, track, positionMs: 0, paused: false, onseek: () => {} } as any);
  return asked;
};

it('come by themselves once Spotify answers again', async () => {
  const asked = begin();
  await vi.advanceTimersByTimeAsync(10);
  expect(screen.getByText("The words didn't come through.")).toBeTruthy();
  asked.mockResolvedValue(LYRICS);
  await vi.advanceTimersByTimeAsync(4000);
  expect(screen.getByText('Here comes the light')).toBeTruthy();
});

it('or when Try again is pressed', async () => {
  const asked = begin();
  await vi.advanceTimersByTimeAsync(200000);
  asked.mockResolvedValue(null);
  await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await vi.advanceTimersByTimeAsync(10);
  expect(screen.getByText('No words on this one.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

it('are asked for again when the song goes for a moment and comes back, not looked for for ever', async () => {
  const spotify = createFakeSpotify();
  const asked = vi.spyOn(spotify, 'lyrics').mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(LYRICS);
  const props = { spotify, positionMs: 0, paused: false, onseek: () => {} };
  const { rerender } = render(Words, { ...props, track } as any);
  await rerender({ ...props, track: null });
  await rerender({ ...props, track: { ...track } });
  await vi.advanceTimersByTimeAsync(10);
  expect(screen.getByText('Here comes the light')).toBeTruthy();
  // (found: the song gone and back doesn't ask a third time)
  await rerender({ ...props, track: null });
  await rerender({ ...props, track });
  expect(asked).toHaveBeenCalledTimes(2);
});

it('open at the sung line at once; from then on they glide', async () => {
  const went = vi.fn();
  Element.prototype.scrollTo = went as any;
  const spotify = createFakeSpotify();
  vi.spyOn(spotify, 'lyrics').mockResolvedValue({ synced: true, provider: 'M', lines: [0, 1, 2, 3].map((i) => ({ ms: i * 1000, text: `line ${i}` })) });
  const props = { spotify, track, paused: false, onseek: () => {} };
  const { rerender } = render(Words, { ...props, positionMs: 2500 } as any);
  await vi.advanceTimersByTimeAsync(10);
  await rerender({ ...props, positionMs: 3500 } as any);
  expect(went.mock.calls.map(([to]) => to.behavior)).toEqual(['auto', 'smooth']);
  delete (Element.prototype as any).scrollTo;
});
