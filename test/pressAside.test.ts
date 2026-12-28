// The pressings are drawn on a thread of their own, and on this one where that can't be (src/lib/pressAside.ts).
const made: { onmessage?: (e: unknown) => void; onerror?: () => void; asked: { id: number; size: number }[]; ended: boolean }[] = [];
let blocked = false;
vi.mock('../src/lib/press.worker?worker&inline', () => ({
  default: class {
    asked: { id: number; size: number }[] = [];
    ended = false;
    constructor() {
      if (blocked) throw new Error('not allowed');
      made.push(this);
    }
    postMessage(m: { id: number; size: number }) {
      this.asked.push(m);
    }
    terminate() {
      this.ended = true;
    }
  },
}));

const ask = (size: number) => ({ press: 'ink' as const, colours: ['#000000', '#444444', '#ffffff'] as [string, string, string], seed: 1, size });
const fresh = async () => (await import('../src/lib/pressAside')).drawnAside;

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('Worker', class {});
  made.length = 0;
  blocked = false;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a pressing drawn aside', () => {
  it('gives each asker its own pixels, whatever order they come in, from one thread', async () => {
    const drawn = await fresh();
    const [a, b] = [drawn(ask(2)), drawn(ask(3))];
    const [w] = made;
    expect(made).toHaveLength(1);
    const [first, second] = w!.asked;
    w!.onmessage!({ data: { id: second!.id, pixels: 'B' } });
    w!.onmessage!({ data: { id: first!.id, pixels: 'A' } });
    expect(await a).toBe('A');
    expect(await b).toBe('B');
  });

  it('gives null, now and from then on, where the thread fails, never answers or may not start', async () => {
    let drawn = await fresh();
    const failing = [drawn(ask(2)), drawn(ask(3))];
    made[0]!.onerror!();
    expect(await Promise.all(failing)).toEqual([null, null]);
    expect(await drawn(ask(2))).toBeNull();
    expect(made).toHaveLength(1);
    expect(made[0]!.ended).toBe(true);

    vi.resetModules();
    vi.useFakeTimers();
    drawn = await fresh();
    const silent = drawn(ask(2));
    vi.advanceTimersByTime(5000);
    expect(await silent).toBeNull();

    vi.resetModules();
    blocked = true;
    expect(await (await fresh())(ask(2))).toBeNull();
  });
});
