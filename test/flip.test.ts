// With a record open in the 2D view, ← and → (or the two buttons by its ×) open the cover before or after it.
import { fireEvent } from '@testing-library/svelte';
import { setAlbumOpens, setSleeveFlies } from '../src/lib/settings.svelte';
import { startArrows } from '../src/twod/arrows';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const album = (id: string) => ({ uri: `spotify:album:${id}`, name: `Record ${id}`, artists: [{ name: 'The Fakes', uri: 'spotify:artist:fakes' }], coverUrl: `cover:${id}`, songs: [{ ...fakeTrack(`Song of ${id}`, `spotify:album:${id}`), n: 1, disc: 1 }] });
const tile = (id: string) => `<div class="acc-tile" data-uri="spotify:album:${id}" tabindex="0" title="Record ${id}"><div class="acc-tile-img"><img src="cover:${id}"></div></div>`;
const card = (id: string) => document.querySelector<HTMLElement>(`[data-uri="spotify:album:${id}"]`)!;
const cover = (id: string) => card(id).querySelector<HTMLElement>('.acc-tile-img')!;
const settle = () => new Promise((r) => setTimeout(r, 30));
const open = () => document.querySelector('.nib-pull-back:not(.leaving) h3, .nib-drop h3')?.textContent;
const key = async (k: string, on: Element = document.activeElement ?? document.body) => {
  await fireEvent.keyDown(on, { key: k });
  await settle();
};

describe.each(['sleeve', 'drop'] as const)('flipping through the covers (%s)', (how) => {
  let stops: (() => void)[] = [];
  beforeEach(() => {
    localStorage.clear();
    setAlbumOpens(how);
    setSleeveFlies(true);
    // (b twice, side by side: the same record isn't the next one)
    document.body.innerHTML = `<div class="Root__main-view"><div class="acc-page"><div class="acc-grid" style="grid-template-columns: 1fr 1fr">${tile('a')}${tile('b')}${tile('b')}${tile('c')}<input id="typed"></div></div></div>`;
    stops = [startDrops(createFakeSpotify({ albums: ['a', 'b', 'c'].map(album) })), startArrows()];
  });
  afterEach(() => {
    for (const stop of stops) stop();
    setAlbumOpens('drop');
  });

  it('→ opens the next, ← the one before, and at the ends it stays', async () => {
    await fireEvent.click(card('a'));
    await settle();
    expect(open()).toBe('Record a');
    await key('ArrowRight');
    expect(open()).toBe('Record b');
    await key('ArrowRight');
    expect(open()).toBe('Record c');
    await key('ArrowRight');
    expect(open()).toBe('Record c');
    await key('ArrowLeft');
    await key('ArrowLeft');
    expect(open()).toBe('Record a');
    await key('ArrowLeft');
    expect(open()).toBe('Record a');
    expect(document.querySelectorAll('.nib-pull, .nib-drop')).toHaveLength(1);
  });

  it('closing goes back to the cover you ended on', async () => {
    await fireEvent.click(card('a'));
    await settle();
    await key('ArrowRight');
    if (how === 'sleeve') expect([cover('a').style.visibility, cover('b').style.visibility]).toEqual(['', 'hidden']);
    await key('Escape');
    expect(document.querySelector('.nib-pull, .nib-drop')).toBeNull();
    expect(cover('b').style.visibility).toBe('');
    expect(document.activeElement).toBe(card('b'));
  });

  it('has a button for each way, and none leads nowhere', async () => {
    await fireEvent.click(card('a'));
    await settle();
    const button = (name: string) => document.querySelector<HTMLButtonElement>(`.nib-pull-back:not(.leaving) [aria-label="${name}"], .nib-drop [aria-label="${name}"]`)!;
    expect([button('The one before').disabled, button('The next one').disabled]).toEqual([true, false]);
    button('The next one').focus();
    await fireEvent.click(button('The next one'));
    await settle();
    expect(open()).toBe('Record b');
    // (pressed again and again: it stays under your finger)
    expect(document.activeElement).toBe(button('The next one'));
  });

  it("isn't for a field you type in, nor with ⌘ (Spotify's own next song)", async () => {
    await fireEvent.click(card('a'));
    await settle();
    await key('ArrowRight', document.querySelector('#typed')!);
    await fireEvent.keyDown(document.body, { key: 'ArrowRight', metaKey: true });
    await settle();
    expect(open()).toBe('Record a');
  });
});
