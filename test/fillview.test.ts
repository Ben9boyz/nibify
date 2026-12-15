// #24 Fill the view: with "An album opens" on Spotify's page, a pill makes that page fill the view (as Lite mode's
// albums do), without Lite mode; off, it floats over the 2D view as before.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { loadSettings, setAlbumOpens, setFillView, setLite } from '../src/lib/settings.svelte';
import { startSleeve } from '../src/lib/sleeve';
import { startDrops } from '../src/twod/drop';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);
let stop = () => {};
afterEach(() => {
  stop();
  stop = () => {};
  setFillView(false);
  setAlbumOpens('drop');
  setLite(false);
  document.body.innerHTML = '';
});

describe('the Fill the view pill, in Settings → 2D → Behaviour', () => {
  const opens = () => screen.getByRole('radiogroup', { name: 'An album opens' });
  const fill = () => within(opens()).queryByRole('button', { name: 'Fill the view' });

  it("shows only while Spotify's page is chosen, and is kept", async () => {
    localStorage.clear();
    render(SettingsButton, { spotify: createFakeSpotify({ start: '/accueil' }) });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(fill()).toBeNull();
    await fireEvent.click(within(opens()).getByRole('radio', { name: 'Spotify’s page' }));
    expect(fill()!.getAttribute('aria-pressed')).toBe('false');
    await fireEvent.click(fill()!);
    expect(fill()!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/fills the view/)).toBeTruthy();
    expect(saved()).toMatchObject({ albumOpens: 'pull', fillView: true });
    expect(loadSettings().fillView).toBe(true);
    await fireEvent.click(within(opens()).getByRole('radio', { name: 'Nibify’s sleeve' }));
    expect(fill()).toBeNull();
  });
});

describe('an album opened from the 2D view, with Fill the view', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = `
      <div class="Root__main-view"><div class="acc-page"><div class="acc-grid" style="grid-template-columns: 100px 100px">
        <div class="acc-card" data-uri="spotify:album:a" tabindex="0"><div class="acc-cover"><img src="cover:a"></div></div>
      </div></div></div>`;
  });

  it("opens Spotify's page straight away, nothing flying, without Lite mode", async () => {
    setAlbumOpens('pull');
    setFillView(true);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/album/a');
    expect(document.querySelector('.nib-drop, .nib-flip, .nib-flight, .nib-pull')).toBeNull();
  });

  it('fills the view: no sleeve, no 2D view under it; with the pill off, the sleeve floats over the 2D view as before', () => {
    document.body.innerHTML = '<div class="Root__main-view"></div>';
    setAlbumOpens('pull');
    setFillView(true);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(document.body.classList.contains('nib-sleeve')).toBe(false);
    setFillView(false);
    spotify.navigate('/accueil');
    spotify.navigate('/album/a');
    expect(document.body.classList.contains('nib-sleeve')).toBe(true);
  });

  it("is let be by the other choices: the pill counts only with Spotify's page", async () => {
    setAlbumOpens('drop');
    setFillView(true);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/accueil');
    expect(document.querySelector('.nib-drop')).toBeTruthy();
  });
});
