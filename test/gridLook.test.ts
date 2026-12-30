// Tune the room → 2D covers: how many covers to a row, and whether their names sit under them or show on hover.
import { flushSync } from 'svelte';
import { loadSettings, setCoverLine, setLabels, setPerRow, setRowsLinked } from '../src/lib/settings.svelte';
import { startGridLook } from '../src/twod/look.svelte';

const root = document.documentElement;

describe('the 2D covers', () => {
  let stop = () => {};
  beforeEach(() => {
    localStorage.clear();
    setRowsLinked(false);
    setPerRow(0);
    setPerRow(0, 'albums');
    setLabels('under');
  });
  afterEach(() => stop());

  it('are as compact has them by default: as many as fit, names under', () => {
    expect(loadSettings()).toMatchObject({ perRow: 0, labels: 'under' });
    stop = startGridLook();
    flushSync();
    expect(root.dataset.nibPlaylistsRow).toBeUndefined();
    expect(root.classList.contains('nib-names-over')).toBe(false);
  });

  it('can be so many to a row, and their names only on hover; remembered', () => {
    stop = startGridLook();
    setPerRow(7);
    setLabels('hover');
    flushSync();
    expect(root.dataset.nibPlaylistsRow).toBe('7');
    expect(root.style.getPropertyValue('--nib-playlists-row')).toBe('7');
    expect(root.classList.contains('nib-names-over')).toBe(true);
    expect(loadSettings()).toMatchObject({ perRow: 7, labels: 'hover' });
  });

  it('has its own count for playlists and for albums, or one for both', () => {
    stop = startGridLook();
    setPerRow(12);
    setPerRow(8, 'albums');
    flushSync();
    expect([root.dataset.nibPlaylistsRow, root.dataset.nibAlbumsRow]).toEqual(['12', '8']);
    setRowsLinked(true); // (the albums take the playlists' count)
    flushSync();
    expect([root.dataset.nibPlaylistsRow, root.dataset.nibAlbumsRow]).toEqual(['12', '12']);
    expect(root.hasAttribute('data-nib-rows-linked')).toBe(true);
    setPerRow(6, 'albums');
    expect(loadSettings()).toMatchObject({ perRow: 6, perRowAlbums: 6, rowsLinked: true });
    setPerRow(0);
    expect(loadSettings()).toMatchObject({ perRow: 0, perRowAlbums: 0 });
  });

  it('takes the one count saved before for both', () => {
    localStorage.setItem('nibify:settings', JSON.stringify({ perRow: 7 }));
    expect(loadSettings()).toMatchObject({ perRow: 7, perRowAlbums: 7, rowsLinked: false });
  });

  it('keeps a count to what makes sense', () => {
    setPerRow(40);
    expect(loadSettings().perRow).toBe(20);
    setPerRow(1);
    expect(loadSettings().perRow).toBe(3);
  });

  it('has no line round covers until it is switched on, at once and for good; one saved when it was on by itself is off too', () => {
    const lined = vi.fn();
    stop = startGridLook(lined);
    flushSync();
    expect([loadSettings().coverLine, lined.mock.calls.length]).toEqual([false, 0]);
    localStorage.setItem('nibify:settings', JSON.stringify({ coverLine: true }));
    expect(loadSettings().coverLine).toBe(false);
    setCoverLine(true);
    flushSync();
    expect([loadSettings().coverLine, lined.mock.calls.length]).toEqual([true, 1]);
    setCoverLine(false);
  });

  it('hands everything back when stopped', () => {
    stop = startGridLook();
    setPerRow(5);
    flushSync();
    stop();
    expect(root.dataset.nibPlaylistsRow).toBeUndefined();
    expect(root.classList.contains('nib-names-over')).toBe(false);
    expect(root.style.getPropertyValue('--nib-playlists-row')).toBe('');
  });
});
