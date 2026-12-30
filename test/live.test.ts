// The live background's painter (src/lib/live.ts): drawn on a thread of its own, and here where that thread can't be had.
import type { Scene } from '../src/lib/live';

type Sent = Record<string, unknown> & { live: number };
const sent: Sent[] = [];
let on: { onmessage: ((e: unknown) => void) | null; onerror: (() => void) | null } | null = null;
let blocked = false;
vi.mock('../src/lib/card.worker?worker&inline', () => ({
  default: class {
    onmessage = null;
    onerror = null;
    constructor() {
      if (blocked) throw new Error('refused');
      on = this;
    }
    postMessage(m: Sent) {
      sent.push(m);
    }
    terminate() {}
  },
}));
const here = { size: vi.fn(), show: vi.fn(async () => {}), draw: vi.fn(), stop: vi.fn() };
vi.mock('../src/lib/brush', () => ({ brush: vi.fn(() => here) }));

const scene = (more: Partial<Scene> = {}): Scene => ({ theme: 'jazz', picture: '', room: '#102030', veil: 0.4, flow: 1, ...more });
const settle = () => new Promise((r) => setTimeout(r));
const shown = () => {
  const { live, show } = sent.findLast((m) => 'show' in m)!;
  on!.onmessage!({ data: { live, shown: show } });
};
const fresh = async () => (await import('../src/lib/live')).painter;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  sent.length = 0;
  blocked = false;
  on = null;
  vi.stubGlobal('Worker', class {});
  vi.stubGlobal('ResizeObserver', class {
    constructor(private tell: (e: unknown[]) => void) {}
    observe() {
      this.tell([{ contentRect: { width: 1600, height: 900 } }]);
    }
    disconnect() {}
  });
  (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).transferControlToOffscreen = () => ({});
});
afterEach(() => {
  delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).transferControlToOffscreen;
  vi.unstubAllGlobals();
});

it('hands its canvas to the thread, and is ready once that has drawn', async () => {
  const floor = document.createElement('div');
  const p = (await fresh())(floor, vi.fn())!;
  const showing = p.show(scene());
  await settle();
  expect(p.ready()).toBe(false);
  shown();
  await showing;
  expect(p.ready()).toBe(true);
  expect(p.size).toEqual([1600, 900]);
  p.draw({ t: 5, going: true });
  expect(sent.at(-1)).toMatchObject({ draw: { t: 5 } });
  // (a card that can't keep up: fewer pixels)
  expect(p.less()).toBe(true);
  expect(sent.at(-1)).toMatchObject({ size: { wide: 1200, high: 675 } });
  p.stop();
  expect(sent.at(-1)).toMatchObject({ stop: true });
  expect(floor.children).toHaveLength(0);
  expect(here.draw).not.toHaveBeenCalled();
});

it("says so when the card can't, found out over there", async () => {
  const lost = vi.fn();
  (await fresh())(document.createElement('div'), lost);
  on!.onmessage!({ data: { live: sent[0]!.live, lost: true } });
  expect(lost).toHaveBeenCalledTimes(1);
});

it('goes on here, on a new canvas, when the thread breaks before its first picture', async () => {
  const floor = document.createElement('div');
  const lost = vi.fn();
  const p = (await fresh())(floor, lost)!;
  const first = p.canvas;
  const showing = p.show(scene());
  await settle();
  on!.onerror!();
  await showing;
  expect(here.show).toHaveBeenCalledTimes(1);
  expect(p.ready()).toBe(true);
  expect(p.canvas).not.toBe(first);
  expect([...floor.children]).toEqual([p.canvas]);
  p.draw({ t: 1, going: true });
  expect(here.draw).toHaveBeenCalledTimes(1);
  expect(lost).not.toHaveBeenCalled();
});

it('draws here from the start where no thread may be started', async () => {
  blocked = true;
  const p = (await fresh())(document.createElement('div'), vi.fn())!;
  await p.show(scene());
  expect(p.ready()).toBe(true);
  expect(sent).toEqual([]);
});
