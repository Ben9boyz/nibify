// Spotify's Canvas video rests while nibify's turntable (or its sidebar, or its full screen) covers it, and only then.
import { setFullCanvas, setPlayer } from '../src/lib/settings.svelte';
import { startRestVideo, videoReport } from '../src/lib/restVideo';
import { createFakeSpotify, fakeTrack, type FakeSpotify } from '../src/spotify/fake';

type Video = HTMLVideoElement & { state: { playing: boolean } };
function video(over: { muted?: boolean; duration?: number } = {}): Video {
  const v = document.createElement('video') as Video;
  const state: { playing: boolean } = (v.state = { playing: true });
  const has = (name: string, get: () => unknown) => Object.defineProperty(v, name, { configurable: true, get });
  has('paused', () => !state.playing);
  has('muted', () => over.muted ?? true);
  has('duration', () => over.duration ?? 7);
  has('readyState', () => 4);
  has('currentSrc', () => 'blob:canvas');
  v.pause = () => void (state.playing = false);
  v.play = async () => void (state.playing = true);
  document.querySelector('.Root__right-sidebar')!.append(v);
  return v;
}
const songs = [fakeTrack('Morning', 'spotify:album:sun', 100_000)];

describe("Spotify's Canvas under nibify's turntable", () => {
  let spotify: FakeSpotify;
  let stop = () => {};
  const start = () => (stop = startRestVideo(spotify, { everyMs: 500 }));
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.className = '';
    document.body.innerHTML = '<div class="Root__right-sidebar"></div>';
    setPlayer('modified');
    spotify = createFakeSpotify({ start: '/accueil' });
    spotify.play(songs, 'spotify:album:sun');
  });
  afterEach(() => {
    stop();
    setPlayer('nibify');
    document.body.className = '';
    vi.useRealTimers();
  });

  it('rests while covered, and plays on the moment it can be seen', async () => {
    const v = video();
    start();
    expect(v.state.playing).toBe(false);
    expect(videoReport()).toBe('still, silent, 7.0 s, resting (1)');
    document.body.classList.add('nib-np-video');
    await vi.advanceTimersByTimeAsync(0);
    expect(v.state.playing).toBe(true);
    // (full screen shows it itself, unless Settings says not)
    document.body.classList.add('nib-full');
    await vi.advanceTimersByTimeAsync(0);
    expect(v.state.playing).toBe(true);
    setFullCanvas('off');
    await vi.advanceTimersByTimeAsync(1000);
    expect(v.state.playing).toBe(false);
    setFullCanvas('room');
  });

  it("plays for the 3D view's TV", () => {
    const v = video();
    start();
    spotify.navigate('/cd-shelf');
    expect(v.state.playing).toBe(true);
    spotify.navigate('/accueil');
    expect(v.state.playing).toBe(false);
  });

  it('never stops what you may be hearing: a video with sound, a long one, a music video', () => {
    const loud = video({ muted: false });
    const long = video({ duration: 200 });
    const untold = video({ duration: Infinity });
    start();
    vi.advanceTimersByTime(2000);
    expect([loud, long, untold].map((v) => v.state.playing)).toEqual([true, true, true]);
    stop();
    loud.remove();
    long.remove();
    untold.remove();
    spotify.play([{ ...songs[0]!, isVideo: true }], 'spotify:album:sun');
    const music = video();
    start();
    expect(music.state.playing).toBe(true);
  });

  it("leaves original Spotify's panel alone", () => {
    setPlayer('original');
    const v = video();
    start();
    expect(v.state.playing).toBe(true);
  });

  it('one Spotify keeps starting again is let be; the music paused and played again is no such thing', () => {
    const v = video();
    start();
    for (let i = 0; i < 8; i++) {
      v.state.playing = true;
      vi.advanceTimersByTime(5000);
      expect(v.state.playing).toBe(false);
    }
    for (let i = 0; i < 6; i++) {
      v.state.playing = true;
      vi.advanceTimersByTime(500);
    }
    expect(v.state.playing).toBe(true);
    expect(videoReport()).toContain('Spotify kept starting it');
  });

  it("isn't started while the music is paused, and turned off it plays on", () => {
    const v = video();
    start();
    spotify.togglePlay();
    document.body.classList.add('nib-np-video');
    vi.advanceTimersByTime(500);
    expect(v.state.playing).toBe(false);
    spotify.togglePlay();
    document.body.className = '';
    v.state.playing = true;
    vi.advanceTimersByTime(500);
    expect(v.state.playing).toBe(false);
    stop();
    expect(v.state.playing).toBe(true);
  });
});
