// A song's Canvas in nibify's full screen (src/lib/canvasMirror.ts, src/parts/FullCanvas.svelte).
import { render, waitFor } from '@testing-library/svelte';
import FullCanvas from '../src/parts/FullCanvas.svelte';
import { FULL_CANVAS, loadSettings, setFullCanvas } from '../src/lib/settings.svelte';
import { lightOf } from '../src/lib/canvasLight';
import FullScreen from '../src/parts/FullScreen.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const draws = vi.fn();
let clip = 'blob:one';
function panel(over: Record<string, unknown> = {}) {
  document.body.innerHTML = '<div class="Root__right-sidebar"><video></video></div>';
  const v = document.querySelector('video')!;
  let t = 0;
  const is = { readyState: 4, muted: true, loop: true, duration: 6, videoWidth: 720, videoHeight: 1280, error: null, srcObject: null, ...over };
  for (const [k, value] of Object.entries(is)) Object.defineProperty(v, k, { configurable: true, get: () => value });
  Object.defineProperty(v, 'currentSrc', { get: () => clip });
  Object.defineProperty(v, 'currentTime', { get: () => (t += 0.04) });
  return v;
}
const shows = () => document.querySelector('.canvas')!.classList.contains('shows');
const show = (track = fakeTrack('One')) => render(FullCanvas, { track, paused: false, on: 'room' });

beforeEach(() => {
  clip = 'blob:one';
  draws.mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draws } as never);
});
afterEach(() => vi.restoreAllMocks());

it("shows Spotify's own video, goes as the song does, and waits for the next song's", async () => {
  const v = panel();
  const { rerender } = show();
  await waitFor(() => expect(shows()).toBe(true));
  expect(draws.mock.calls[0]![0]).toBe(v);
  expect(document.querySelector<HTMLCanvasElement>('.room canvas')!.width).toBe(720);
  // (the panel has the last one's still)
  await rerender({ track: fakeTrack('Two') });
  await waitFor(() => expect(shows()).toBe(false));
  await new Promise((r) => setTimeout(r, 450));
  expect(shows()).toBe(false);
  clip = 'blob:two';
  await waitFor(() => expect(shows()).toBe(true));
});

it('a music video, with sound or long, is left alone', async () => {
  panel({ muted: false, volume: 1, duration: 200 });
  show();
  await new Promise((r) => setTimeout(r, 450));
  expect(shows()).toBe(false);
  expect(draws).not.toHaveBeenCalled();
});

it('is behind the lyrics until another place is chosen, and that is kept', () => {
  localStorage.clear();
  expect(loadSettings().fullCanvas).toBe('under');
  const kept = (saved: object) => (localStorage.setItem('nibify:settings', JSON.stringify(saved)), loadSettings().fullCanvas);
  // (an 'off' from when it was off by itself: nobody chose it)
  expect(kept({ fullCanvas: 'off', fullCanvasAsked: true })).toBe('under');
  expect(kept({ fullCanvas: 'off', fullCanvasOn: true })).toBe('off');
  // (a place that's gone)
  expect(kept({ fullCanvas: 'beside', fullCanvasAsked: true })).toBe('under');
  expect(kept({ fullCanvas: 'room', fullCanvasAsked: true })).toBe('room');
  setFullCanvas('cover');
  expect(loadSettings().fullCanvas).toBe('cover');
  setFullCanvas('room');
  expect(loadSettings().fullCanvas).toBe('room');
});

it('has every place it can be kept', () => {
  for (const [on] of FULL_CANVAS) {
    setFullCanvas(on);
    expect(loadSettings().fullCanvas).toBe(on);
  }
});

it('how light a Canvas is: by its lighter parts, so a white sky counts over a dark street', () => {
  const px = (...greys: number[]) => greys.flatMap((v) => [v, v, v, 255]);
  expect(lightOf(px(0, 0, 0, 0))).toBe(0);
  expect(lightOf(px(255, 255, 255, 255))).toBeCloseTo(1);
  expect(lightOf(px(0, 0, 0, 255))).toBeCloseTo(1);
  expect(lightOf([])).toBe(1);
});

it('behind the lyrics: it stays with the lyrics on and with them off', async () => {
  clip = 'blob:under';
  panel();
  const spotify = createFakeSpotify();
  spotify.play([fakeTrack('One')], 'spotify:album:one');
  setFullCanvas('under');
  const { unmount } = render(FullScreen, { spotify, onclose: () => {}, tickMs: 10 } as never);
  const video = () => document.querySelector('.canvas.under')!.classList;
  const lyrics = () => document.querySelector<HTMLElement>('.sides [aria-label="Lyrics"]')!;
  await waitFor(() => expect(video().contains('shows')).toBe(true), { timeout: 3000 });
  if (lyrics().getAttribute('aria-pressed') !== 'true') lyrics().click();
  await waitFor(() => expect(document.querySelector('.side')!.classList.contains('under')).toBe(false));
  lyrics().click();
  await waitFor(() => expect(document.querySelector('.side')).toBeNull());
  expect(video().contains('shows')).toBe(true);
  unmount();
  setFullCanvas('off');
});
