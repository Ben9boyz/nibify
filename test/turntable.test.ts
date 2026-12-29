import { render } from '@testing-library/svelte';
import Deck from '../src/parts/Deck.svelte';
import { fakeTrack } from '../src/spotify/fake';
import Turntable from '../src/parts/Turntable.svelte';

it('the lamp on the plinth is lit while a record turns, and only then', async () => {
  const { rerender } = render(Turntable, { label: 'x', description: 'x', deck: 'wood', playing: true });
  const lit = () => document.querySelector('.knobs')!.classList.contains('lit');
  expect(lit()).toBe(true);
  await rerender({ playing: false });
  expect(lit()).toBe(false);
  await rerender({ playing: true, blank: true });
  expect(lit()).toBe(false);
  // (without a body, the record and the arm alone)
  await rerender({ deck: 'none' });
  expect(document.querySelector('.knobs')).toBeNull();
  expect(document.querySelector('.arm')).toBeTruthy();
});

it('for another record the arm lifts, swings away, and comes down on the new one; playing on, it only creeps', async () => {
  vi.useFakeTimers();
  const arm = () => document.querySelector<SVGGElement>('.arm')!;
  const at = () => [Number(arm().dataset.angle), arm().classList.contains('up')];
  const go = async (ms: number) => void (await vi.advanceTimersByTimeAsync(ms));
  const { rerender } = render(Turntable, { label: 'x', description: 'x', playing: true, record: 'a', needle: 0.5 });
  expect(at()).toEqual([21, false]);
  await rerender({ needle: 0.51 });
  expect(at()).toEqual([21.2, false]);
  await rerender({ record: 'b', needle: 0 });
  await go(50);
  expect(at()).toEqual([21.2, true]);
  await go(250);
  expect(at()).toEqual([0, true]);
  await go(800);
  expect(at()).toEqual([12, true]);
  await go(700);
  expect(at()).toEqual([12, false]);
  // (another song on it: up, over, down)
  await rerender({ needle: 0.5 });
  await go(100);
  expect(at()).toEqual([12, true]);
  await go(900);
  expect(at()).toEqual([21, false]);
  vi.useRealTimers();
});

it('the platter comes up to full speed, and turns on a little as it is stopped', async () => {
  vi.useFakeTimers();
  const spin = { playbackRate: 1 };
  Element.prototype.getAnimations = () => [spin] as never;
  const { rerender } = render(Turntable, { label: 'x', description: 'x', playing: false });
  const on = () => document.querySelector('.vinyl')!.classList.contains('on');
  expect(on()).toBe(false);
  await rerender({ playing: true });
  expect([on(), spin.playbackRate < 0.2]).toEqual([true, true]);
  await vi.advanceTimersByTimeAsync(1200);
  expect(spin.playbackRate).toBe(1);
  await rerender({ playing: false });
  await vi.advanceTimersByTimeAsync(300);
  expect(on()).toBe(true);
  expect(spin.playbackRate).toBeLessThan(0.8);
  await vi.advanceTimersByTimeAsync(1000);
  expect(on()).toBe(false);
  delete (Element.prototype as Partial<Element>).getAnimations;
  vi.useRealTimers();
});

it('another record set out for the deck: the one there goes at once, sleeve and all, and is back only if nothing comes', async () => {
  const { rerender } = render(Deck, { track: fakeTrack('One', 'spotify:album:a'), paused: false, record: 'a', ontake: () => {} });
  const slv = () => document.querySelector('.slv:not(.spot)')!;
  expect(slv().classList.contains('gone')).toBe(false);
  await rerender({ leaving: true, ready: false });
  expect(slv().classList.contains('gone')).toBe(true);
  // (laid down, and it's this one, in a sleeve of its own: the one that left doesn't show again, fading into it)
  const before = document.querySelector('.slv .sleeve')!;
  expect(before).toBeTruthy();
  const other = fakeTrack('Two', 'spotify:album:b');
  await rerender({ track: other, record: 'b', leaving: false, ready: true });
  await vi.waitFor(() => expect(slv().classList.contains('gone')).toBe(false));
  expect(document.querySelector('.slv .sleeve')).not.toBe(before);
  expect(document.querySelectorAll('.plat')).toHaveLength(1);
  // (a song of the same record: it's this one that comes back)
  await rerender({ leaving: true });
  await rerender({ track: { ...other, uri: 'spotify:track:next' }, leaving: false });
  await vi.waitFor(() => expect(slv().classList.contains('gone')).toBe(false));
});
