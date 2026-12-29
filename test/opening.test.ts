// With "An album opens" on Spotify's page, that page always fills the view (as Lite mode's albums do); opened nibify's own
// way, the record looks out of the cover only if asked to.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { loadSettings, setAlbumOpens, setLite, setRecordPeeks } from '../src/lib/settings.svelte';
import { startDrops } from '../src/twod/drop';
import AlbumDrop from '../src/parts/AlbumDrop.svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

let stop = () => {};
afterEach(() => {
  stop();
  stop = () => {};
  setRecordPeeks(false);
  setAlbumOpens('drop');
  setLite(false);
  document.body.innerHTML = '';
});

describe('Record peeking out, in Settings → 2D', () => {
  const peeks = () => screen.queryByRole('switch', { name: /Record peeking out/ });

  it("is off until chosen, kept, and only there while nibify's own way of opening is", async () => {
    localStorage.clear();
    expect(loadSettings().recordPeeks).toBe(false);
    render(SettingsButton, { spotify: createFakeSpotify({ start: '/accueil' }) });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(peeks()!.getAttribute('aria-checked')).toBe('false');
    await fireEvent.click(peeks()!);
    expect(loadSettings().recordPeeks).toBe(true);
    await fireEvent.click(screen.getByRole('radio', { name: 'Spotify’s page' }));
    expect(peeks()).toBeNull();
    expect(screen.getByText(/fills the view/)).toBeTruthy();
  });

  it.each([true, false])('on: %s, the open album shows its record so', (on) => {
    setRecordPeeks(on);
    render(AlbumDrop, { spotify: createFakeSpotify(), uri: 'spotify:album:a', shown: { name: 'A', coverUrl: null }, onclose: () => {} });
    expect(!!document.querySelector('.slv .vinyl')).toBe(on);
    expect(document.querySelector('.slv .jacket')).toBeTruthy();
  });
});

describe('an album opened from the 2D view as Spotify’s page', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = `
      <div class="Root__main-view"><div class="acc-page"><div class="acc-grid" style="grid-template-columns: 100px 100px">
        <div class="acc-card" data-uri="spotify:album:a" tabindex="0"><div class="acc-cover"><img src="cover:a"></div></div>
      </div></div></div>`;
  });

  it("opens Spotify's page straight away, nothing flying, without Lite mode", async () => {
    setAlbumOpens('pull');
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/album/a');
    expect(document.querySelector('.nib-drop, .nib-flip, .nib-flight, .nib-pull')).toBeNull();
  });

  it("stays in the 2D view with the other choices", async () => {
    setAlbumOpens('drop');
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/accueil');
    expect(document.querySelector('.nib-drop')).toBeTruthy();
  });
});
