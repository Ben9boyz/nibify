import { afterLayout } from '../src/lib/afterLayout';

describe('measuring after the layout', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is told once, and not at all when called off', () => {
    const told: (() => void)[] = [];
    const gone = vi.fn();
    vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { told.push(cb); } observe() {} disconnect = gone; });
    const read = vi.fn();
    afterLayout(document.body, read);
    expect(read).not.toHaveBeenCalled();
    told[0]!();
    expect(read).toHaveBeenCalledTimes(1);
    expect(gone).toHaveBeenCalledTimes(1);
    afterLayout(document.body, read)();
    expect(gone).toHaveBeenCalledTimes(2);
  });

  it('reads at once where nothing can tell', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const read = vi.fn();
    afterLayout(document.body, read);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
