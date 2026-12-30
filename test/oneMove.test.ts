// The Now Playing panel's cards as the song changes (src/lib/oneMove.ts), and long work in pieces (src/lib/pieces.ts).
import { oneMove } from '../src/lib/oneMove';
import { inPieces } from '../src/lib/pieces';

it('the cards stand where they were while held, and glide in one move once let go', () => {
  const looks: (() => void)[] = [];
  vi.stubGlobal('ResizeObserver', class { constructor(go: () => void) { looks.push(go); } observe() {} disconnect() {} });
  const column = document.createElement('div');
  const tops = new Map<Element, number>();
  const made: { el: Element; frames: Keyframe; id?: string; cancel: ReturnType<typeof vi.fn>; onfinish?: () => void }[] = [];
  const card = (top: number) => {
    const el = document.createElement('div');
    tops.set(el, top);
    Object.defineProperties(el, { offsetHeight: { value: 50 }, offsetTop: { get: () => tops.get(el) } });
    el.animate = ((frames: Keyframe, how: KeyframeAnimationOptions) => {
      const one = { el, frames, id: how.id, cancel: vi.fn() };
      made.push(one);
      return one;
    }) as never;
    // (it would have the page styled anew, once a card)
    el.getAnimations = () => { throw new Error('asked of the card'); };
    column.append(el);
    return el;
  };
  const [a, b] = [card(0), card(60)];
  const move = oneMove();
  move.watch(column);
  looks[0]!();
  expect(made).toHaveLength(0);
  move.hold();
  tops.set(b, 100);
  const c = card(160);
  looks[0]!();
  expect(made.map((m) => [m.el === b ? 'b' : m.el === c ? 'c' : 'a', m.id])).toEqual([['b', 'nib-card-held'], ['c', 'nib-card-held']]);
  expect(made[0]!.frames.transform).toEqual(['translateY(-40px)', 'translateY(-40px)']);
  // (moved again meanwhile: from where it stood, and the last hold off it)
  tops.set(b, 120);
  looks[0]!();
  expect(made[0]!.cancel).toHaveBeenCalled();
  expect(made[2]!.frames.transform).toEqual(['translateY(-60px)', 'translateY(-60px)']);
  move.release();
  looks.at(-1)!();
  expect(made[2]!.cancel).toHaveBeenCalled();
  expect(made.slice(-2).map((m) => m.id)).toEqual(['nib-card-glide', 'nib-card-glide']);
  expect(made.at(-2)!.frames.transform).toEqual(['translateY(-60px)', 'none']);
  // (stopped: nothing left on any, one Spotify has taken away since neither)
  c.remove();
  move.stop();
  for (const m of made) expect(m.cancel).toHaveBeenCalled();
  expect(a).toBeTruthy();
  vi.unstubAllGlobals();
});

it('long work in pieces: left and taken up again till it’s done, or called off', async () => {
  let n = 0;
  const steps = function* () {
    while (n < 5) {
      const until = performance.now() + 4;
      while (performance.now() < until);
      n++;
      yield;
    }
  };
  const done = vi.fn();
  inPieces(steps(), done);
  await vi.waitFor(() => expect(n).toBeGreaterThan(0));
  expect(n).toBeLessThan(5);
  await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(n).toBe(5);
  n = 0;
  const off = inPieces(steps(), done);
  await vi.waitFor(() => expect(n).toBeGreaterThan(0));
  off();
  const at = n;
  await new Promise((r) => setTimeout(r, 120));
  expect(n).toBe(at);
});
