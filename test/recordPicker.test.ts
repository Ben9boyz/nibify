import { fireEvent, render, waitFor } from '@testing-library/svelte';
import { expect, it, vi } from 'vitest';
import RecordPicker from '../src/parts/RecordPicker.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

const rec = (n: number) => ({ uri: `spotify:album:${n}`, name: `R${n}`, by: 'Åse', imageUrl: null });
vi.mock('../src/lib/vibe', async (real) => ({ ...(await real<object>()), vibeOf: async () => [1, 2, 3].map(rec) }));

it('the records at the edge come further out the nearer the mouse, the nearest most, and let go of it once away', async () => {
  const spotify = createFakeSpotify();
  vi.spyOn(spotify, 'shelf').mockResolvedValue({ albums: [1, 2, 3, 4].map(rec), playlists: [] });
  // (three of 56 px, one under another, at the right edge of a window of 1000)
  const real = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const i = [...document.querySelectorAll('.edge .peek')].indexOf(this);
    return { right: 1000, left: 960, top: i < 0 ? 0 : 100 + i * 64, height: 56 } as DOMRect;
  };
  const props = { spotify, still: false, now: { uri: 'spotify:track:z', artists: ['Åse'], from: [] }, onhold: () => {} };
  const { rerender } = render(RecordPicker, { props });
  await waitFor(() => expect(document.querySelectorAll('.edge .peek').length).toBe(3), { timeout: 4000 });
  const near = () => [...document.querySelectorAll<HTMLElement>('.edge .peek')].map((e) => Number(e.style.getPropertyValue('--near')));
  const move = async (clientX: number, clientY: number) => {
    await fireEvent(window, new MouseEvent('pointermove', { clientX, clientY }));
    await new Promise((r) => requestAnimationFrame(r));
  };
  await move(200, 128);
  expect(near()).toEqual([0, 0, 0]);
  await move(700, 128);
  const far = near();
  expect(far[0]).toBeGreaterThan(0);
  await move(900, 128);
  const close = near();
  expect(close[0]).toBeGreaterThan(far[0]!);
  expect(close[0]).toBeGreaterThan(close[2]!);
  await move(990, 256);
  expect(near()[2]).toBe(1);
  // (out of sight: nothing is worked out)
  await rerender({ still: true });
  await move(200, 128);
  expect(near()[2]).toBe(1);
  Element.prototype.getBoundingClientRect = real;
});
