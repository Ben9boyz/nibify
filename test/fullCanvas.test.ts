// A song's Canvas in nibify's full screen (src/lib/canvasMirror.ts, src/parts/FullCanvas.svelte).
import { render, waitFor } from '@testing-library/svelte';
import FullCanvas from '../src/parts/FullCanvas.svelte';
import { loadSettings, setCanvasLow, setFullCanvas } from '../src/lib/settings.svelte';
import { fakeTrack } from '../src/spotify/fake';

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

it('is a choice, off until it is asked for, and kept', () => {
  localStorage.clear();
  expect(loadSettings().fullCanvas).toBe('off');
  // (kept from when it was on by itself: nobody asked)
  localStorage.setItem('nibify:settings', JSON.stringify({ fullCanvas: 'room' }));
  expect(loadSettings().fullCanvas).toBe('off');
  setFullCanvas('cover');
  expect(loadSettings().fullCanvas).toBe('cover');
  setFullCanvas('room');
  expect(loadSettings().canvasLow).toBe(false);
  setCanvasLow(true);
  expect(loadSettings().canvasLow).toBe(true);
  setCanvasLow(false);
});
