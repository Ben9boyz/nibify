// The room's cover is blurred and toned on a thread of its own, and on this one where that can't be (src/lib/gradeAside.ts).
let w: { asked: { id: number; how: string }[]; onmessage?: (e: unknown) => void } | null = null;
const here = vi.fn(async () => 'here');
vi.mock('../src/lib/grade', () => ({ gradedHere: here }));
vi.mock('../src/lib/grade.worker?worker&inline', () => ({
  default: class {
    asked: { id: number; how: string }[] = [];
    constructor() {
      w = this;
    }
    postMessage(m: { id: number; how: string }) {
      this.asked.push(m);
    }
    terminate() {}
  },
}));
const img = {} as HTMLImageElement;
const graded = async () => (await import('../src/lib/gradeAside')).graded;

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('Worker', class {});
  vi.stubGlobal('createImageBitmap', async () => ({}));
  here.mockClear();
  w = null;
});
afterEach(() => vi.unstubAllGlobals());

it('is done there', async () => {
  const done = (await graded())(img, 'clear');
  await vi.waitFor(() => expect(w?.asked).toHaveLength(1));
  expect(w!.asked[0]!.how).toBe('clear');
  w!.onmessage!({ data: { id: w!.asked[0]!.id, done: 'there' } });
  expect(await done).toBe('there');
  expect(here).not.toHaveBeenCalled();
});

it('is done here where that thread couldn’t, or the picture can’t be handed over', async () => {
  const g = await graded();
  const done = g(img, 'deep');
  await vi.waitFor(() => expect(w?.asked).toHaveLength(1));
  w!.onmessage!({ data: { id: w!.asked[0]!.id, done: null } });
  expect(await done).toBe('here');
  vi.stubGlobal('createImageBitmap', undefined);
  expect(await g(img, 'deep')).toBe('here');
  expect(w!.asked).toHaveLength(1);
});
