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
  it('opens one panel with a tab for each place, and Esc closes it back to ⚙', async () => {
    open();
    await fireEvent.click(gear());
    const panel = screen.getByRole('dialog', { name: 'Settings' });
    expect(within(panel).getAllByRole('tab').map((t) => t.textContent?.trim())).toEqual(['Room', 'Player', 'Record', 'Library', '2D', '3D', 'Shortcuts']);
    expect(screen.getByRole('tab', { name: 'Room' }).getAttribute('aria-selected')).toBe('true');
    expect(gear().getAttribute('aria-expanded')).toBe('true');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(gear());
  });

  it('says so when the processor draws Spotify, not the graphics card', async () => {
    const asked = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    open();
    await fireEvent.click(gear());
    expect(screen.queryByText(/hardware acceleration/)).toBeNull(); // (not while it opens)
    expect(await screen.findByText(/hardware acceleration/)).toBeTruthy();
    asked.mockRestore();
  });

  it('Tab goes round inside it, not on to what lies behind', async () => {
    open();
    await fireEvent.click(gear());
    const panel = screen.getByRole('dialog', { name: 'Settings' });
    const last = [...panel.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].findLast((x) => x.tabIndex >= 0 && !x.matches(':disabled'))!;
    last.focus();
    expect(await fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);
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

  it('opens on 2D in the 2D view, and ← → go round the tabs', async () => {
    open('/accueil');
    await fireEvent.click(gear());
    const twoD = screen.getByRole('tab', { name: '2D' });
    expect(twoD.getAttribute('aria-selected')).toBe('true');
    await fireEvent.keyDown(twoD, { key: 'ArrowRight' });
    await fireEvent.keyDown(screen.getByRole('tab', { name: '3D' }), { key: 'ArrowRight' });
    await fireEvent.keyDown(screen.getByRole('tab', { name: 'Shortcuts' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Room' }).getAttribute('aria-selected')).toBe('true');
    await fireEvent.keyDown(screen.getByRole('tab', { name: 'Room' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Shortcuts' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Find a song in a long playlist')).toBeTruthy();
  });

  // each place's settings, under headings that say what they change; one with nothing under it is left out
  const headings = () => within(screen.getByRole('tabpanel')).getAllByRole('heading').map((h) => h.textContent);
  it('every tab: headings that say what they change, an empty one left out', async () => {
    open();
    await fireEvent.click(gear());
    expect(headings()).toEqual(['Colours']);
    await tab('Player');
    expect(headings()).toEqual(['Where it is', 'How you listen']);
    await tab('Record');
    expect(headings()).toEqual(['The record', 'The turntable']);
    await tab('Library');
    expect(headings()).toEqual(['On the left']);
    await tab('2D');
    expect(headings()).toEqual(['Covers', 'Albums and playlists', 'Your plays']);
    await tab('3D');
    expect(headings()).toEqual(['The case', 'The room', 'Light', 'Movement', 'Drawing']);
  });

  /** the heading a setting (found by its name) sits under, on the tab open */
  const under = (el: HTMLElement) => el.closest('section')?.querySelector('h4')?.textContent;
  const group = (name: string) => screen.getByRole('radiogroup', { name });
  const toggle = (name: string) => screen.getByRole('switch', { name });
  it('every setting is in its place', async () => {
    open();
    const { setLibrary } = await import('../src/lib/settings.svelte');
    setLibrary(true);
    await fireEvent.click(gear());
    expect(under(group('Look'))).toBe('Colours');
    await tab('Record');
    for (const g of ['Pressing', 'Label', 'Sleeve']) expect(under(group(g))).toBe('The record');
    for (const g of ['Tonearm', 'Turntable', 'Tilt']) expect(under(group(g))).toBe('The turntable');
    await tab('Player');
    expect(under(group('Spotify opens in'))).toBe('How you listen');
    expect(under(group('The player is in'))).toBe('Where it is');
    await tab('Library');
    expect(under(toggle('Library on the left'))).toBe('On the left');
    expect(under(toggle('Liked Songs'))).toBe('What it holds');
    expect(under(toggle('Folders'))).toBe('What it holds');
    expect(under(toggle('Collapse for Albums and Artists'))).toBe('On the left');
    await tab('2D');
    expect(under(screen.getByRole('slider', { name: 'Playlists per row' }))).toBe('Covers');
    expect(under(group('Names'))).toBe('Covers');
    expect(under(toggle('Play counts on the covers'))).toBe('Your plays');
    expect(under(group('An album opens'))).toBe('Albums and playlists');
    expect(under(toggle('Keep a note of my plays'))).toBe('Your plays');
    expect(under(toggle('Seasons by themselves'))).toBe('Albums and playlists');
    expect(under(toggle('Playlists by owner'))).toBe('Albums and playlists');
    await tab('3D');
    for (const g of ['Case size', 'Case plastic']) expect(under(group(g))).toBe('The case');
    for (const g of ['Wood', 'Wall', 'Lyrics on the whiteboard']) expect(under(group(g))).toBe('The room');
    expect(under(toggle('Star glints on the case'))).toBe('The case');
    for (const s of ['Light follows the time of day', 'A lamp follows the pointer', 'Dust in the light']) expect(under(toggle(s))).toBe('Light');
    expect(under(group('Speed'))).toBe('Movement');
    expect(under(toggle('Sway'))).toBe('Movement');
    expect(under(toggle('Dividers'))).toBe('The room');
    expect(under(toggle('The TV corner'))).toBe('The room');
    setLibrary(false);
  });

  it('the library: only "Library on the left" until it is on', async () => {
    open();
    await fireEvent.click(gear());
    await tab('Library');
    expect(screen.queryByRole('switch', { name: 'Liked Songs' })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Collapse for Albums and Artists' })).toBeNull();
    await fireEvent.click(toggle('Library on the left'));
    expect(saved().library).toBe(true);
    expect(headings()).toEqual(['On the left', 'What it holds']);
    await fireEvent.click(toggle('Library on the left'));
  });

  it('the library: a Dynamic switch, shown with the library on, kept, and marking the page while on', async () => {
    open();
    const { setLibrary, loadSettings } = await import('../src/lib/settings.svelte');
    const { startLibrary } = await import('../src/library.svelte');
    const stopLibrary = startLibrary(createFakeSpotify());
    await fireEvent.click(gear());
    await tab('Library');
    expect(screen.queryByRole('switch', { name: 'Dynamic' })).toBeNull();
    setLibrary(true);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Dynamic' })).toBeTruthy());
    const dynamic = screen.getByRole('switch', { name: 'Dynamic' });
    expect(dynamic.getAttribute('aria-checked')).toBe('false');
    expect(under(dynamic)).toBe('On the left');
    await fireEvent.click(dynamic);
    expect(dynamic.getAttribute('aria-checked')).toBe('true');
    expect(loadSettings().libraryDynamic).toBe(true);
    await waitFor(() => expect(document.body.classList.contains('nib-library-dynamic')).toBe(true));
    setLibrary(false);
    await waitFor(() => expect(document.body.classList.contains('nib-library-dynamic')).toBe(false));
    await fireEvent.click(gear());
    stopLibrary();
    const { setLibraryDynamic } = await import('../src/lib/settings.svelte');
    setLibraryDynamic(false);
  });

  it('Lite mode sits under the tabs, on every tab, and is the same switch as before', async () => {
    open();
    await fireEvent.click(gear());
    for (const name of ['Room', 'Player', 'Record', 'Library', '2D', '3D', 'Shortcuts']) {
      await tab(name);
      const lite = toggle('Lite mode');
      expect(screen.getByRole('tabpanel').contains(lite)).toBe(false);
    }
    await fireEvent.click(toggle('Lite mode'));
    expect(saved().lite).toBe(true);
    await fireEvent.click(toggle('Lite mode'));
    expect(saved().lite).toBe(false);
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

  describe('Player: Free or Intentional, and where the player is', () => {
    it("asks about the lock only in Intentional", async () => {
      open();
      await fireEvent.click(gear());
      await tab('Player');
      expect(screen.queryByRole('radiogroup', { name: 'The lock is asked' })).toBeNull();
      await pick('Spotify opens in', 'Intentional');
      await pick('The lock is asked', 'After it starts');
      await pick('Locking an album', 'Stays where you are');
      await pick('The player is in', 'Original Spotify');
      expect(saved()).toMatchObject({ startMode: 'intentional', lockAsk: 'after', lockFullScreen: false, player: 'original' });
    });
  });

  describe('Record: the turntable base; Player: what each place says', () => {
    it('shows the base kept, and a choice is kept', async () => {
      open();
      localStorage.setItem('nibify:settings', JSON.stringify({ deck: 'white' }));
      const { loadSettings, setDeck } = await import('../src/lib/settings.svelte');
      setDeck(loadSettings().deck);
      await fireEvent.click(gear());
      await tab('Record');
      const base = screen.getByRole('radiogroup', { name: 'Turntable' });
      expect(within(base).getAllByRole('radio').map((r) => r.textContent)).toEqual(['None', 'Wood', 'Black', 'White']);
      expect(within(base).getByRole('radio', { name: 'White' }).getAttribute('aria-checked')).toBe('true');
      await pick('Turntable', 'Black');
      expect(saved().deck).toBe('black');
      expect(loadSettings().deck).toBe('black');
    });

    it('a fresh start has the Nibify player, and playlists in one grid', async () => {
      const { loadSettings } = await import('../src/lib/settings.svelte');
      const { read2D } = await import('../src/lib/views');
      localStorage.clear();
      expect(loadSettings().player).toBe('modified');
      expect(read2D(createFakeSpotify()).splitPlaylists).toBe(false);
      localStorage.setItem('nibify:settings', JSON.stringify({ player: 'nibify' }));
      expect(loadSettings().player).toBe('nibify');
    });

    it('Nibify player says what it does, and has the Canvas videos switch (kept), which the others lack', async () => {
      open();
      await fireEvent.click(gear());
      await tab('Player');
      await pick('The player is in', 'Sidebar player');
      expect(screen.queryByRole('switch', { name: 'Canvas videos' })).toBeNull();
      await pick('The player is in', 'Nibify player');
      expect(screen.getByText(/the turntable at its top/)).toBeTruthy();
      const canvas = screen.getByRole('switch', { name: 'Canvas videos' });
      expect(canvas.getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(canvas);
      expect(saved().canvasVideo).toBe(false);
      expect(screen.getByText(/never Spotify’s video/)).toBeTruthy();
      await fireEvent.click(canvas);
      expect(saved().canvasVideo).toBe(true);
      const turntable = screen.getByRole('switch', { name: 'Turntable' });
      expect(turntable.getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(turntable);
      expect(saved().panelTurntable).toBe(false);
      expect(screen.getByText(/as in the bottom bar/)).toBeTruthy();
      await fireEvent.click(turntable);
      await pick('The player is in', 'Original Spotify');
      expect(screen.queryByRole('switch', { name: 'Canvas videos' })).toBeNull();
      expect(screen.queryByRole('switch', { name: 'Turntable' })).toBeNull();
      await pick('The player is in', 'Sidebar player');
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
      await fireEvent.input(screen.getByRole('slider', { name: 'Playlists per row' }), { target: { value: '6' } });
      expect(screen.getByText('6')).toBeTruthy();
      await pick('Names', 'On hover');
      await pick('An album opens', 'Nibify’s sleeve');
      expect(screen.getByText(/turns over to its songs/)).toBeTruthy();
      expect(saved()).toMatchObject({ perRow: 6, labels: 'hover', albumOpens: 'sleeve' });
      await fireEvent.click(screen.getByRole('button', { name: 'Playlists: Auto, as many as fit' }));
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

    it('Quality: the shelf\'s own value and choices, under Drawing, written where the shelf keeps it and told to it live (#25)', async () => {
      open();
      localStorage.setItem('cd-shelf:quality', 'medium');
      const told: unknown[] = [];
      const listen = (e: Event) => told.push((e as CustomEvent).detail);
      window.addEventListener('cd-shelf:quality', listen);
      await fireEvent.click(gear());
      await tab('3D');
      const quality = screen.getByRole('radiogroup', { name: 'Quality' });
      expect(quality.closest('section')?.querySelector('h4')?.textContent).toBe('Drawing');
      expect(within(quality).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Auto', 'High', 'Medium', 'Low']);
      expect(within(quality).getByRole('radio', { name: 'Medium' }).getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(within(quality).getByRole('radio', { name: 'Low' }));
      expect(localStorage.getItem('cd-shelf:quality')).toBe('low');
      expect(told).toEqual(['low']);
      expect(within(quality).getByRole('radio', { name: 'Low' }).getAttribute('aria-checked')).toBe('true');
      window.removeEventListener('cd-shelf:quality', listen);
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
