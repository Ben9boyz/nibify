// The sound of a record over the music (src/lib/vinylSound.ts), and where a record's songs change (src/lib/discs.ts).
import { flushSync } from 'svelte';
import { bandsOf, grooveAt } from '../src/lib/discs';
import { setVinylSound } from '../src/lib/settings.svelte';
import { groove, loudness, startVinylSound } from '../src/lib/vinylSound';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

describe('vinyl sound', () => {
  const RATE = 8000;
  const wear = { hiss: 0.005, rumble: 0.02, ticks: 10, loud: 0.2, scratches: 1 };
  it('runs on into its own beginning, and stays under the music', () => {
    const [left, right] = groove(RATE, { ...wear, ticks: 0, scratches: 0 });
    expect(left.length).toBe(right.length);
    expect(Math.abs(left[0]! - left.at(-1)!)).toBeLessThan(0.02);
    for (const side of groove(RATE, wear)) expect(side.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(0.7);
    expect([loudness(1, false), loudness(0.5, false), loudness(1, true)]).toEqual([1, 0.125, 0]);
  });

  it('is off till it is turned on, sounds while music plays here, and never touches the music', async () => {
    vi.useFakeTimers();
    const gain = { value: 0, cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn((v: number) => (gain.value = v)) };
    const made = vi.fn();
    const landed = vi.fn();
    class Sound {
      sampleRate = RATE;
      currentTime = 0;
      state = 'running';
      constructor() {
        made();
      }
      createGain = () => ({ gain, connect() {} });
      createBuffer = (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
      createBufferSource = () => ({ connect() {}, stop() {}, start: landed });
      suspend = async () => {};
      close = async () => {};
    }
    vi.stubGlobal('AudioContext', Sound);
    const spotify = createFakeSpotify();
    const song = (name: string, album: string) => fakeTrack(name, `spotify:album:${album}`);
    spotify.play([song('A', 'x'), song('B', 'x'), song('C', 'y')], 'spotify:playlist:p', 0);
    const touched = (['togglePlay', 'next', 'previous', 'seek', 'setVolume', 'playAlbum'] as const).map((k) => vi.spyOn(spotify, k));
    const stop = startVinylSound(spotify);
    vi.advanceTimersByTime(1000);
    expect(made).not.toHaveBeenCalled();
    setVinylSound('soft');
    flushSync();
    vi.advanceTimersByTime(1000);
    expect(gain.value).toBeCloseTo(loudness(spotify.nowPlaying().volume, false));
    // (the groove, and the needle set down)
    expect(landed).toHaveBeenCalledTimes(2);
    spotify.play([song('B', 'x')], 'spotify:playlist:p', 0);
    vi.advanceTimersByTime(1000);
    expect(landed).toHaveBeenCalledTimes(2);
    spotify.play([song('C', 'y')], 'spotify:playlist:p', 0);
    vi.advanceTimersByTime(1000);
    expect(landed).toHaveBeenCalledTimes(3);
    // (another of your devices plays: silent here)
    spotify.playsHere = () => false;
    vi.advanceTimersByTime(1000);
    expect(gain.value).toBe(0);
    expect(touched.flatMap((t) => t.mock.calls)).toEqual([]);
    setVinylSound('off');
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

it("a record's gaps are where the needle stands as its next song starts", () => {
  expect(grooveAt(12)).toBeCloseTo(0.935, 2);
  expect(grooveAt(30)).toBeCloseTo(0.524, 2);
  const half = grooveAt(21) * 100;
  expect(bandsOf([0.5], 'lp')).toContain(`${(half - 0.4).toFixed(2)}% ${(half + 0.35).toFixed(2)}%`);
  expect(bandsOf([], 'lp')).toBe('radial-gradient(circle closest-side, transparent 0 100%)');
});
