// The one ⚙, in Spotify's top bar next to the profile: Tune the room, the 2D view's settings and the 3D shelf's, in
// one panel, in place of the three buttons there were (the sidebar's, compact's and the shelf's).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { startSettingsButton } from '../src/settingsButton';
import { createFakeSpotify } from '../src/spotify/fake';

const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);

function open(start = '/') {
  localStorage.clear();
  const spotify = createFakeSpotify({ start, stored: { 'accueil:settings': JSON.stringify({ showPlays: false, chipAxis: 'moods' }) } });
  render(SettingsButton, { spotify });
  return spotify;
}
const gear = () => screen.getByRole('button', { name: 'Settings' });
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

describe('the one ⚙', () => {
  it('opens one panel with four tabs, and Esc closes it back to ⚙', async () => {
    open();
    await fireEvent.click(gear());
    const panel = screen.getByRole('dialog', { name: 'Settings' });
    expect(within(panel).getAllByRole('tab').map((t) => t.textContent?.trim().slice(1))).toEqual(['Look', 'Listening', '2D', '3D']);
    expect(gear().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(gear());
  });

  it('has the 2D/3D switch beside it, which opens the other view and remembers it', async () => {
    const spotify = open('/accueil');
    const three = screen.getByRole('button', { name: '3D' });
    await fireEvent.click(three);
    await waitFor(() => expect(spotify.location()).toBe('/cd-shelf'));
    expect(three.getAttribute('aria-pressed')).toBe('true');
    expect(saved().view).toBe('3d');
    await fireEvent.click(screen.getByRole('button', { name: '2D' }));
    await waitFor(() => expect(spotify.location()).toBe('/accueil'));
  });

  it('opens on the tab of the view you are in', async () => {
    open('/cd-shelf');
    await fireEvent.click(gear());
    expect(screen.getByRole('tab', { name: '3D' }).getAttribute('aria-selected')).toBe('true');
  });

  const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: group === 'Look' ? new RegExp(`^${name}`) : name }));

  describe('Look: Album, Spotify, or Custom', () => {
    it('Album and Spotify set the whole look; the parts show only under Custom', async () => {
      open();
      await fireEvent.click(gear());
      await pick('Look', 'Spotify');
      expect(saved()).toMatchObject({ look: 'spotify', background: 'spotify', accent: 'spotify', scheme: 'dark', coverGlow: false });
      expect(screen.queryByRole('radiogroup', { name: 'Background' })).toBeNull();
      await pick('Look', 'Album');
      expect(saved()).toMatchObject({ look: 'album', background: 'album', accent: 'album', scheme: 'auto', coverGlow: true, coverStrength: 'full' });
      await pick('Look', 'Custom');
      // (Custom starts from the look you had)
      expect(saved()).toMatchObject({ look: 'custom', background: 'album' });
      await pick('Background', 'Spotify black');
      await pick('Brightness', 'Always light');
      await pick('Album blur behind', 'Soft');
      await pick('Accent colour', 'Spotify green');
      expect(saved()).toMatchObject({ background: 'spotify', scheme: 'light', coverGlow: true, coverStrength: 'faint', accent: 'spotify' });
      await pick('Album blur behind', 'Off');
      expect(saved().coverGlow).toBe(false);
    });

    it('"Pick…" shows a colour well, and what is picked there is kept', async () => {
      open();
      await fireEvent.click(gear());
      await pick('Look', 'Custom');
      expect(screen.queryByLabelText('Pick the background colour')).toBeNull();
      await pick('Background', 'Pick…');
      await fireEvent.input(screen.getByLabelText('Pick the background colour'), { target: { value: '#123456' } });
      await pick('Accent colour', 'Pick…');
      await fireEvent.input(screen.getByLabelText('Pick the accent colour'), { target: { value: '#ff8800' } });
      expect(saved()).toMatchObject({ background: 'custom', backgroundColour: '#123456', accent: 'custom', accentColour: '#ff8800' });
    });

    it('← → move between the looks', async () => {
      open();
      await fireEvent.click(gear());
      await pick('Look', 'Album');
      await fireEvent.keyDown(within(screen.getByRole('radiogroup', { name: 'Look' })).getByRole('radio', { name: /Album/ }), { key: 'ArrowRight' });
      expect(saved().look).toBe('spotify');
    });

    it('settings saved before there was one choice open on the look they make', async () => {
      const { loadSettings } = await import('../src/lib/settings.svelte');
      localStorage.setItem('nibify:settings', JSON.stringify({ room: 'record' }));
      expect(loadSettings().look).toBe('album');
      localStorage.setItem('nibify:settings', JSON.stringify({ background: 'spotify', accent: 'spotify', scheme: 'dark', coverGlow: false }));
      expect(loadSettings().look).toBe('spotify');
      localStorage.setItem('nibify:settings', JSON.stringify({ room: 'clock' }));
      expect(loadSettings().look).toBe('custom');
    });
  });

  describe('Listening: Free or Intentional, and the player', () => {
    it("asks about the lock only in Intentional", async () => {
      open();
      await fireEvent.click(gear());
      await tab('Listening');
      expect(screen.queryByRole('radiogroup', { name: 'The lock is asked' })).toBeNull();
      await pick('Spotify opens in', 'Intentional');
      await pick('The lock is asked', 'After it starts');
      await pick('Locking an album', 'Stays where you are');
      await pick('The player is in', 'Original Spotify');
      expect(saved()).toMatchObject({ startMode: 'intentional', lockAsk: 'after', lockFullScreen: false, player: 'original' });
    });
  });

  describe("2D: compact's settings, in Spotify's storage", () => {
    it('shows them as they are, and a switch writes them back and tells the 2D view', async () => {
      const spotify = open();
      const told = vi.fn();
      window.addEventListener('accueil:settings', told);
      await fireEvent.click(gear());
      await tab('2D');
      const plays = screen.getByRole('switch', { name: 'Play counts on the covers' });
      expect(plays.getAttribute('aria-checked')).toBe('false');
      expect(screen.getByRole('switch', { name: 'Seasons by themselves' }).getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(plays);
      expect(plays.getAttribute('aria-checked')).toBe('true');
      // the rest kept, chipAxis (set elsewhere) included
      expect(JSON.parse(spotify.stored('accueil:settings')!)).toMatchObject({ showPlays: true, chipAxis: 'moods', seasons: true });
      expect(told).toHaveBeenCalledTimes(1);
      window.removeEventListener('accueil:settings', told);
    });

    it('covers to a row, their names and how an album opens', async () => {
      open();
      await fireEvent.click(gear());
      await tab('2D');
      await fireEvent.input(screen.getByRole('slider', { name: 'Covers per row' }), { target: { value: '6' } });
      expect(screen.getByText('6 to a row')).toBeTruthy();
      await pick('Names', 'On hover');
      await pick('An album opens', 'Nibify’s sleeve');
      expect(screen.getByText(/turns over to its songs/)).toBeTruthy();
      expect(saved()).toMatchObject({ perRow: 6, labels: 'hover', albumOpens: 'sleeve' });
      await fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
      expect(saved().perRow).toBe(0);
    });

    it("leaves out the library sidebar, which Nibify always hides, and the 2D view's own update check", async () => {
      open();
      await fireEvent.click(gear());
      await tab('2D');
      expect(screen.queryByRole('switch', { name: /sidebar|library|panel/i })).toBeNull();
      expect(screen.queryByRole('switch', { name: /update/i })).toBeNull();
    });
  });

  describe("3D: the shelf's settings, in localStorage", () => {
    it('a choice and a switch are written and sent to the shelf live', async () => {
      open();
      localStorage.setItem('cd-shelf:settings', JSON.stringify({ pins: ['spotify:album:a'], dust: false }));
      const told: unknown[] = [];
      const listen = (e: Event) => told.push((e as CustomEvent).detail);
      window.addEventListener('cd-shelf:settings', listen);
      await fireEvent.click(gear());
      await tab('3D');
      const dust = screen.getByRole('switch', { name: 'Dust in the light' });
      expect(dust.getAttribute('aria-checked')).toBe('false');
      await fireEvent.click(screen.getByRole('radio', { name: 'Smoky' }));
      await fireEvent.click(dust);
      const shelf = JSON.parse(localStorage.getItem('cd-shelf:settings')!);
      expect(shelf).toMatchObject({ glass: 'smoky', dust: true, pins: ['spotify:album:a'] });
      expect(told.at(-1)).toMatchObject({ glass: 'smoky', dust: true });
      expect(screen.getByRole('radio', { name: 'Smoky' }).getAttribute('aria-checked')).toBe('true');
      window.removeEventListener('cd-shelf:settings', listen);
    });

    it('paints the wall: the look’s own, or one of the shelf’s colours', async () => {
      open();
      await fireEvent.click(gear());
      await tab('3D');
      await fireEvent.click(screen.getByRole('radio', { name: 'Wall #23332b' }));
      expect(JSON.parse(localStorage.getItem('cd-shelf:settings')!).wall).toBe('#23332b');
      await fireEvent.click(screen.getByRole('radio', { name: "The look's own wall" }));
      expect(JSON.parse(localStorage.getItem('cd-shelf:settings')!).wall).toBe('');
    });

    it("everything else opens the shelf's own panel, behind its hidden chip", async () => {
      open('/cd-shelf');
      const head = document.createElement('header');
      head.className = 'cds-head';
      head.innerHTML = '<button class="cds-chip" aria-haspopup="listbox" aria-expanded="false">Sort</button><button class="cds-chip" aria-expanded="false">Shelf settings</button>';
      document.body.appendChild(head);
      const own = vi.fn();
      head.lastElementChild!.addEventListener('click', own);
      await fireEvent.click(gear());
      await fireEvent.click(screen.getByRole('button', { name: /Everything else/ }));
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(own).toHaveBeenCalledTimes(1));
      head.remove();
    });
  });
});

describe('in the top bar', () => {
  it('sits just before the profile button, and comes back if Spotify redraws the bar', () => {
    document.body.innerHTML = '<div class="Root__globalNav"><div class="right"><button data-testid="user-widget-link">me</button></div></div>';
    const stop = startSettingsButton(createFakeSpotify(), { everyMs: 5 });
    flushSync();
    const profile = document.querySelector('[data-testid="user-widget-link"]')!;
    expect(profile.previousElementSibling?.id).toBe('nibify-settings');
    expect(document.querySelector('#nibify-settings button[aria-label="Settings"]')).toBeTruthy();
    stop();
    expect(document.getElementById('nibify-settings')).toBeNull();
  });

  it('floats at the top right when the profile button is not found', () => {
    document.body.innerHTML = '';
    const stop = startSettingsButton(createFakeSpotify(), { everyMs: 5 });
    const host = document.getElementById('nibify-settings')!;
    expect(host.parentElement).toBe(document.body);
    expect(host.classList.contains('floating')).toBe(true);
    stop();
  });
});
