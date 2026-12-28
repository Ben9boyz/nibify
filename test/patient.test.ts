import { AGAIN_MS, patiently, SLOW_MS } from '../src/lib/patient';

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('read from Spotify on a bad line', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('what fails is asked for again by itself, afresh, until it comes', async () => {
    const got = vi.fn();
    const failed = vi.fn();
    const ask = vi.fn(async (fresh: boolean) => {
      if (ask.mock.calls.length < 3) throw new Error('no');
      return fresh;
    });
    patiently(ask, { got, failed });
    await flush();
    expect(failed).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(AGAIN_MS[0]! + AGAIN_MS[1]!);
    expect(got).toHaveBeenCalledExactlyOnceWith(true);
    await vi.advanceTimersByTimeAsync(200_000);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('it gives up asking by itself after a while; asked to, it starts anew', async () => {
    const ask = vi.fn(async () => Promise.reject(new Error('no')));
    const p = patiently(ask, { got: vi.fn(), failed: vi.fn() });
    await vi.advanceTimersByTimeAsync(500_000);
    expect(ask).toHaveBeenCalledTimes(1 + AGAIN_MS.length);
    p.again();
    await flush();
    expect(ask).toHaveBeenCalledTimes(2 + AGAIN_MS.length);
    p.stop();
    await vi.advanceTimersByTimeAsync(500_000);
    expect(ask).toHaveBeenCalledTimes(2 + AGAIN_MS.length);
  });

  it('no answer for long counts as failed, but is taken when it comes', async () => {
    const got = vi.fn();
    const failed = vi.fn();
    patiently(() => new Promise((r) => setTimeout(r, SLOW_MS + 5000, 'late')), { got, failed });
    await vi.advanceTimersByTimeAsync(SLOW_MS);
    expect(failed).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(got).toHaveBeenCalledExactlyOnceWith('late');
  });

  it('closed, nothing comes of it any more', async () => {
    const got = vi.fn();
    patiently(() => new Promise((r) => setTimeout(r, 100, 'x')), { got, failed: vi.fn() }).stop();
    await vi.advanceTimersByTimeAsync(200);
    expect(got).not.toHaveBeenCalled();
  });
});
