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
