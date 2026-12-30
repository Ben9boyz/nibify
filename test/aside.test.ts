// A thread beside the window's (src/lib/aside.ts): an answer that's late is one answer, not the end of the thread.
import { asideThread } from '../src/lib/aside';

type Heard = { id: number; n: number };
class Thread {
  onmessage: ((e: unknown) => void) | null = null;
  onerror: (() => void) | null = null;
  heard: Heard[] = [];
  terminate = vi.fn();
  postMessage(m: Heard) {
    this.heard.push(m);
    if (answers) this.answer(m);
  }
  answer = (m: Heard) => this.onmessage?.({ data: { id: m.id, done: m.n * 2 } });
}
let answers = true;
let threads: Thread[] = [];
const make = () => asideThread<{ n: number }, number>(() => (threads.push(new Thread()), threads.at(-1) as unknown as Worker), 100);
const settle = async <T,>(p: Promise<T>): Promise<T> => (await vi.advanceTimersByTimeAsync(200), p);

describe('a thread beside the window’s', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', class {});
    threads = [];
    answers = true;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('one late answer, and it’s asked again the next time', async () => {
    const t = make();
    expect(await settle(t.ask({ n: 2 }))).toBe(4);
    answers = false;
    expect(await settle(t.ask({ n: 3 }))).toBeNull();
    answers = true;
    expect(await settle(t.ask({ n: 4 }))).toBe(8);
    expect(threads.length).toBe(1);
    expect(t.where()).toBe('on their own thread (3, 1 too late)');
  });

  it('none in a row: another is begun, and after a few of them none', async () => {
    const t = make();
    answers = false;
    for (let i = 0; i < 3; i++) expect(await settle(t.ask({ n: i }))).toBeNull();
    expect(threads[0]!.terminate).toHaveBeenCalled();
    answers = true;
    expect(await settle(t.ask({ n: 5 }))).toBe(10);
    expect(threads.length).toBe(2);
    answers = false;
    for (let i = 0; i < 12; i++) await settle(t.ask({ n: i }));
    expect(threads.length).toBe(3);
    expect(t.where()).toBe('on the main one: it never answered');
  });
});
