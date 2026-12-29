// The next song's cover, read before it plays (src/lib/ahead.ts).
import { startAhead } from '../src/lib/ahead';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { setLite } from '../src/lib/settings.svelte';

const song = (n: number, cover: string) => ({ ...fakeTrack(`Song ${n}`), coverUrl: cover });
const songs = [song(1, 'cover:a'), song(2, 'cover:a'), song(3, 'cover:b'), song(4, 'cover:c')];

describe('the next cover', () => {
  let stop = () => {};
  const read = vi.fn(async (_: string) => null);
  beforeEach(() => {
    vi.useFakeTimers();
    read.mockClear();
  });
  afterEach(() => {
    stop();
    setLite(false);
    vi.useRealTimers();
  });
  const begin = (at: number) => {
    const spotify = createFakeSpotify();
    spotify.play(songs, null, at);
    stop = startAhead(spotify, { read, waitMs: 1000 });
    return spotify;
  };

  it('is read once the song has settled, and the one after it', async () => {
    const spotify = begin(1);
    expect(read).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read.mock.calls).toEqual([['cover:b'], ['cover:c']]);
    expect(spotify.nowPlaying().track?.coverUrl).toBe('cover:a');
  });

  it('is left alone while you skip through songs; a record that goes on is passed by', async () => {
    const spotify = begin(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read.mock.calls[0]).toEqual(['cover:b']); // (song 2 is of the same record)
    read.mockClear();
    spotify.next();
    await vi.advanceTimersByTimeAsync(500);
    spotify.next();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledExactlyOnceWith('cover:c');
  });

  it('is read in Lite mode too: a slow computer is what it helps most', async () => {
    setLite(true);
    begin(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledWith('cover:b');
  });
});
