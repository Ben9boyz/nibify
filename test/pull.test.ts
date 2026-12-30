// Tune the room → Album opens → Nibify's sleeve: the cover lifts out of its slot, turns over and fills the 2D section,
// its back the songs; closing puts it back where it came from.
import { fireEvent, screen } from '@testing-library/svelte';
import { loadSettings, setAlbumOpens, setSleeveFlies, settings } from '../src/lib/settings.svelte';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const song = (name: string, n: number) => ({ ...fakeTrack(name, 'spotify:album:x'), n, disc: 1 });
const ALBUM = { uri: 'spotify:album:x', name: 'Turned Over', artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }], coverUrl: 'cover:x', songs: [song('Side B', 1), song('Run-out Groove', 2)] };

function page() {
  document.body.innerHTML = `
    <div class="Root__main-view"><div class="acc-grid">
      <div class="acc-card" data-uri="spotify:album:x" tabindex="0" title="Turned Over"><div class="acc-cover"><img src="cover:x"></div></div>
      <div class="acc-card" data-uri="spotify:album:y" tabindex="0"><div class="acc-cover"></div></div>
    </div></div>`;
}
const card = () => document.querySelector<HTMLElement>('[data-uri="spotify:album:x"]')!;
const pulled = () => document.querySelector<HTMLElement>('.nib-pull');
const settle = () => new Promise((r) => setTimeout(r, 20));

describe('an album pulled out', () => {
  let stop = () => {};
  beforeEach(() => {
    localStorage.clear();
    setAlbumOpens('sleeve');
    setSleeveFlies(true);
    page();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const r = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;
      return this.classList.contains('Root__main-view') ? r(0, 64, 900, 700) : r(40, 300, 160, 160);
    });
    stop = startDrops(createFakeSpotify({ albums: [ALBUM] }));
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    setAlbumOpens('drop');
  });

  it('is a setting, in place and for playlists too by default, remembered; what was kept before that was asked for isn\'t', () => {
    localStorage.clear();
    expect(loadSettings()).toMatchObject({ albumOpens: 'sleeve', listOpens: 'sleeve', opensLinked: true, sleeveFlies: false });
    for (const [kept, is] of [['drop', 'sleeve'], ['pull', 'pull']]) {
      localStorage.setItem('nibify:settings', JSON.stringify({ albumOpens: kept, sleeveFlies: true }));
      expect(loadSettings()).toMatchObject({ albumOpens: is, listOpens: is, sleeveFlies: false });
    }
    setAlbumOpens('drop');
    expect(settings.albumOpens).toBe('drop');
    setAlbumOpens('sleeve');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).albumOpens).toBe('sleeve');
  });

  it('lifts out of its slot, turns over and fills the 2D section with its songs', async () => {
    await fireEvent.click(card());
    expect(document.querySelector('.nib-drop')).toBeNull();
    expect(pulled()).not.toBeNull();
    expect(card().querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('hidden'); // its slot stands empty
    await screen.findByText('Run-out Groove');
    await settle();
    const box = pulled()!;
    expect([box.style.left, box.style.top, box.style.width, box.style.height]).toEqual(['12px', '76px', '876px', '676px']);
  });

  it("fills the view still when Spotify's right panel opens beside it, the window as it was", async () => {
    let width = 900;
    const sized = new Map<Element, () => void>();
    vi.stubGlobal('ResizeObserver', class {
      constructor(public cb: () => void) {}
      observe(el: Element) { sized.set(el, this.cb); }
      disconnect() {}
    });
    try {
      const main = document.querySelector<HTMLElement>('.Root__main-view')!;
      main.getBoundingClientRect = () => ({ left: 0, top: 64, width, height: 700 }) as DOMRect;
      await fireEvent.click(card());
      width = 540;
      sized.get(main)!();
      expect(pulled()!.style.width).toBe('516px');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Sleeve flies out, off: it comes and goes where it lies, its cover left in its slot', async () => {
    expect(loadSettings().sleeveFlies).toBe(true);
    setSleeveFlies(false);
    expect(loadSettings().sleeveFlies).toBe(false);
    const moves: Keyframe[] = [];
    const real = Element.prototype.animate;
    vi.spyOn(Element.prototype, 'animate').mockImplementation(function (this: Element, ...a) {
      if (this.matches('.nib-pull, .nib-pull-dim')) moves.push(...(a[0] as Keyframe[]));
      return real.apply(this, a);
    });
    try {
      await fireEvent.click(card());
      expect(card().querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('');
      expect(pulled()!.classList.contains('out')).toBe(true);
      await screen.findByText('Run-out Groove');
      await fireEvent.keyDown(document.body, { key: 'Escape' });
      await settle();
      expect(pulled()).toBeNull();
      expect(document.activeElement).toBe(card());
      expect(moves.length).toBeGreaterThan(4);
      expect(moves.flatMap((k) => Object.keys(k)).filter((k) => k !== 'opacity')).toEqual([]);
    } finally {
      setSleeveFlies(true);
    }
  });

  it('goes back into its slot on Esc or ×, and the focus with it', async () => {
    await fireEvent.click(card());
    await settle();
    await fireEvent.keyDown(window, { key: 'Escape' });
    await settle();
    expect(pulled()).toBeNull();
    expect(card().querySelector<HTMLElement>('.acc-cover')!.style.visibility).toBe('');
    expect(document.activeElement).toBe(card());
    await fireEvent.click(card());
    await fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await settle();
    expect(pulled()).toBeNull();
  });

  it('Esc closes it though Spotify keeps the key for itself, or leaves a hidden window in the page; one that shows has it first', async () => {
    const keeps = (e: Event) => (e.preventDefault(), e.stopImmediatePropagation());
    document.addEventListener('keydown', keeps, true);
    document.body.insertAdjacentHTML('beforeend', '<div id="hid" aria-hidden="true"><div role="dialog" aria-modal="true"></div></div><div id="shows" role="dialog" aria-modal="true"></div>');
    await fireEvent.click(card());
    await settle();
    await fireEvent.keyDown(pulled()!, { key: 'Escape' });
    await settle();
    expect(pulled()).not.toBeNull();
    document.querySelector('#shows')!.remove();
    await fireEvent.keyDown(pulled()!, { key: 'Escape' });
    await settle();
    expect(pulled()).toBeNull();
    document.removeEventListener('keydown', keeps, true);
  });

  it('takes the keyboard with it, and keeps Tab inside until it goes back', async () => {
    card().focus();
    await fireEvent.keyDown(card(), { key: 'Enter' });
    expect(document.activeElement).toBe(pulled());
    await screen.findByText('Run-out Groove');
    await fireEvent.keyDown(pulled()!, { key: 'Tab', shiftKey: true });
    const last = document.activeElement as HTMLElement;
    expect(pulled()!.contains(last) && last !== pulled()).toBe(true);
    await fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
    // (what had the focus went away)
    (document.activeElement as HTMLElement).blur();
    await fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(pulled()!.contains(document.activeElement)).toBe(true);
    await fireEvent.keyDown(window, { key: 'Escape' });
    await settle();
    expect(document.activeElement).toBe(card());
  });

  it('a drop-down opened from the keyboard takes it in, one opened with the mouse leaves it', async () => {
    setAlbumOpens('drop');
    card().focus();
    await fireEvent.click(card());
    expect(document.activeElement).toBe(card());
    await fireEvent.keyDown(window, { key: 'Escape' });
    await fireEvent.keyDown(card(), { key: 'Enter', repeat: true });
    expect(document.querySelector('.nib-drop')).toBeNull();
    await fireEvent.keyDown(card(), { key: 'Enter' });
    expect(document.activeElement).toBe(document.querySelector('.nib-drop'));
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(card());
  });
});
