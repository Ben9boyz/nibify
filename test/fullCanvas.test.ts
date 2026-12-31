// A song's Canvas in nibify's full screen (src/lib/canvasMirror.ts, src/parts/FullCanvas.svelte).
import { render, waitFor } from '@testing-library/svelte';
import FullCanvas from '../src/parts/FullCanvas.svelte';
import { CANVAS_LOOKS, FULL_CANVAS, hasLook, loadSettings, setCanvasLook, setCanvasLow, setFullCanvas } from '../src/lib/settings.svelte';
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

it('has every place it can be kept, and nothing else', () => {
  for (const on of ['room', 'behind', 'under', 'beside', 'cover', 'over', 'stand', 'words', 'deck'] as const) {
    setFullCanvas(on);
    expect(loadSettings().fullCanvas).toBe(on);
  }
  localStorage.setItem('nibify:settings', JSON.stringify({ fullCanvas: 'ceiling', fullCanvasAsked: true }));
  expect(loadSettings().fullCanvas).toBe('off');
  setFullCanvas('off');
});

it('where the lyrics are: their button brings them over it, and the Canvas back', async () => {
  clip = 'blob:words';
  panel();
  const spotify = createFakeSpotify();
  spotify.play([fakeTrack('One')], 'spotify:album:one');
  setFullCanvas('words');
  const { unmount } = render(FullScreen, { spotify, onclose: () => {}, tickMs: 10 } as never);
  const lyrics = () => document.querySelector<HTMLElement>('.sides [aria-label="Lyrics"]')!;
  const side = () => document.querySelector('.side')!.classList.contains('under');
  await waitFor(() => expect(side()).toBe(true), { timeout: 3000 });
  expect(lyrics().getAttribute('aria-pressed')).toBe('false');
  lyrics().click();
  await waitFor(() => expect(side()).toBe(false));
  expect(lyrics().getAttribute('aria-pressed')).toBe('true');
  lyrics().click();
  await waitFor(() => expect(side()).toBe(true));
  unmount();
  setFullCanvas('off');
});

it('its look is kept, soft till another is chosen, and is only asked where it stands by itself', () => {
  localStorage.clear();
  expect(loadSettings().canvasLook).toBe('soft');
  for (const [look] of CANVAS_LOOKS) {
    setCanvasLook(look);
    expect(loadSettings().canvasLook).toBe(look);
    const { unmount } = render(FullCanvas, { track: fakeTrack('One'), paused: false, on: 'room', look });
    expect(document.querySelector('.canvas.room')!.classList.contains('soft')).toBe(true);
    unmount();
  }
  setCanvasLook('soft');
  expect(FULL_CANVAS.map(([on]) => on).filter(hasLook)).toEqual(['beside', 'cover', 'over', 'stand', 'words', 'deck']);
});

it('how light a Canvas is: by its lighter parts, so a white sky counts over a dark street', () => {
  const px = (...greys: number[]) => greys.flatMap((v) => [v, v, v, 255]);
  expect(lightOf(px(0, 0, 0, 0))).toBe(0);
  expect(lightOf(px(255, 255, 255, 255))).toBeCloseTo(1);
  expect(lightOf(px(0, 0, 0, 255))).toBeCloseTo(1);
  expect(lightOf([])).toBe(1);
});

it('behind the lyrics: it stays with the lyrics on and with them off, and is turned down only under them', async () => {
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
  await waitFor(() => expect(video().contains('over')).toBe(true));
  expect(document.querySelector('.side')!.classList.contains('under')).toBe(false);
  lyrics().click();
  await waitFor(() => expect(video().contains('over')).toBe(false));
  expect(video().contains('shows')).toBe(true);
  expect(document.querySelector('.side')).toBeNull();
  unmount();
  setFullCanvas('off');
});
