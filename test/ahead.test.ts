// The next song's cover, read before it plays (src/lib/ahead.ts).
import { startAhead } from '../src/lib/ahead';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { setLite } from '../src/lib/settings.svelte';

const song = (n: number, cover: string) => ({ ...fakeTrack(`Song ${n}`), coverUrl: cover });
const songs = [song(1, 'cover:a'), song(2, 'cover:a'), song(3, 'cover:b'), song(4, 'cover:c')];

describe('the next cover', () => {
  let stop = () => {};
  const read = vi.fn(async () => null);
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

  it('is read once the song has settled, and only once', async () => {
    const spotify = begin(1);
    expect(read).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledExactlyOnceWith('cover:b');
    spotify.play(songs, null, 1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('is left alone while you skip through songs, and when the same record goes on', async () => {
    const spotify = begin(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).not.toHaveBeenCalled(); // (song 2 is of the same record)
    spotify.next();
    await vi.advanceTimersByTimeAsync(500);
    spotify.next();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledExactlyOnceWith('cover:c');
  });

  it('is not read in Lite mode', async () => {
    setLite(true);
    begin(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).not.toHaveBeenCalled();
  });
});
