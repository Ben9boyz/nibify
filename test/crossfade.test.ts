import { crossfade } from '../src/lib/crossfade';

describe('the crossfade between the views', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.className = '';
  });

  it('fades the main view out, changes page while it is hidden, then fades it back', async () => {
    const went: string[] = [];
    const done = crossfade(() => went.push('go'), { ms: 300 });
    expect(document.body.classList.contains('nib-fade')).toBe(true);
    expect(went).toEqual([]);
    await vi.advanceTimersByTimeAsync(150);
    expect(went).toEqual(['go']);
    await vi.advanceTimersByTimeAsync(200);
    await done;
    expect(document.body.classList.contains('nib-fade')).toBe(false);
  });

  it('with reduced motion, just changes page', async () => {
    const went: string[] = [];
    await crossfade(() => went.push('go'), { ms: 300, reducedMotion: true });
    expect(went).toEqual(['go']);
    expect(document.body.classList.contains('nib-fade')).toBe(false);
  });

  it('a second switch mid-fade wins, and the view still comes back', async () => {
    const went: string[] = [];
    void crossfade(() => went.push('a'), { ms: 300 });
    await vi.advanceTimersByTimeAsync(50);
    const last = crossfade(() => went.push('b'), { ms: 300 });
    await vi.advanceTimersByTimeAsync(400);
    await last;
    expect(went).toEqual(['b']);
    expect(document.body.classList.contains('nib-fade')).toBe(false);
  });
});
