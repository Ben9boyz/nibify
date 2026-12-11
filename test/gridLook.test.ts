// Tune the room → 2D covers: how many covers to a row, and whether their names sit under them or show on hover.
import { flushSync } from 'svelte';
import { loadSettings, setLabels, setPerRow } from '../src/lib/settings.svelte';
import { startGridLook } from '../src/twod/look.svelte';

const root = document.documentElement;

describe('the 2D covers', () => {
  let stop = () => {};
  beforeEach(() => {
    localStorage.clear();
    setPerRow(0);
    setLabels('under');
  });
  afterEach(() => stop());

  it('are as compact has them by default: as many as fit, names under', () => {
    expect(loadSettings()).toMatchObject({ perRow: 0, labels: 'under' });
    stop = startGridLook();
    flushSync();
    expect(root.dataset.nibPerRow).toBeUndefined();
    expect(root.dataset.nibLabels).toBe('under');
  });

  it('can be so many to a row, and their names only on hover; remembered', () => {
    stop = startGridLook();
    setPerRow(7);
    setLabels('hover');
    flushSync();
    expect(root.dataset.nibPerRow).toBe('7');
    expect(root.style.getPropertyValue('--nib-per-row')).toBe('7');
    expect(root.dataset.nibLabels).toBe('hover');
    expect(loadSettings()).toMatchObject({ perRow: 7, labels: 'hover' });
  });

  it('keeps a count to what makes sense', () => {
    setPerRow(40);
    expect(loadSettings().perRow).toBe(10);
    setPerRow(1);
    expect(loadSettings().perRow).toBe(3);
  });

  it('hands everything back when stopped', () => {
    stop = startGridLook();
    setPerRow(5);
    flushSync();
    stop();
    expect(root.dataset.nibPerRow).toBeUndefined();
    expect(root.dataset.nibLabels).toBeUndefined();
    expect(root.style.getPropertyValue('--nib-per-row')).toBe('');
  });
});
