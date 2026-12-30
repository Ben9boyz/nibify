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
  it('gives each asker its own picture, whatever order they come in, from one thread', async () => {
    const drawn = await fresh();
    const [a, b] = [drawn(ask(2)), drawn(ask(3))];
    const [w] = made;
    expect(made).toHaveLength(1);
    const [first, second] = w!.asked;
    w!.onmessage!({ data: { id: second!.id, done: 'B' } });
    w!.onmessage!({ data: { id: first!.id, done: 'A' } });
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

// Read back from the graphics card, a picture has the window stand still until the card gets to it: 1.2 s on the owner's.
it("no canvas that's read back is put on the graphics card", async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(ts|svelte)$/.test(f));
  const asked = files.flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/getContext\('2d'[^)]*\)/g)].map((m) => `${f}: ${m[0]}`));
  expect(asked.length).toBeGreaterThan(3);
  // (a Canvas's pictures, and the live background's on its way off, are only shown; from the video to memory and back would be the slow way)
  for (const f of ['lastPicture', 'canvasMirror', 'dance']) expect(readFileSync(`src/lib/${f}.ts`, 'utf8')).not.toMatch(/getImageData|toBlob|toDataURL/);
  expect(asked.filter((a) => !a.includes('willReadFrequently: true') && !/(lastPicture|canvasMirror|dance)\.ts/.test(a))).toEqual([]);
});
