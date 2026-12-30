// The one ⚙, in Spotify's top bar next to the profile: Tune the room, the 2D view's settings and the 3D shelf's, in
// one panel, in place of the three buttons there were (the sidebar's, compact's and the shelf's).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { startSettingsButton } from '../src/settingsButton';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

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
    expect(within(panel).getAllByRole('tab').map((t) => t.textContent?.trim())).toEqual(['Home', 'Turntable', 'Colours', 'Player', 'Help']);
    expect(screen.getByRole('tab', { name: 'Home' }).getAttribute('aria-selected')).toBe('true');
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

  it("has no way to the 2D or 3D view beside it: Spotify's Home and the shelf's own button are those", () => {
    open('/accueil');
    expect(screen.queryByRole('button', { name: /2D|3D/ })).toBeNull();
  });

  it('opens on the tab of the view you are in', async () => {
    open('/cd-shelf');
    await fireEvent.click(gear());
    expect(screen.getByRole('tab', { name: '3D shelf' }).getAttribute('aria-selected')).toBe('true');
  });

  it('opens on Home anywhere but at the shelf, whose settings show only there, and ← → go round the tabs', async () => {
    open('/album/a');
    await fireEvent.click(gear());
    expect(screen.queryByRole('tab', { name: '3D shelf' })).toBeNull();
    const home = screen.getByRole('tab', { name: 'Home' });
    expect(home.getAttribute('aria-selected')).toBe('true');
    await fireEvent.keyDown(home, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Help' }).getAttribute('aria-selected')).toBe('true');
    // (the keys fold away, each place's by itself)
    expect(screen.queryByText('Find a song in a long playlist')).toBeNull();
    await more('An open playlist or album');
    expect(screen.getByText('Find a song in a long playlist')).toBeTruthy();
    await fireEvent.keyDown(screen.getByRole('tab', { name: 'Help' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Home' }).getAttribute('aria-selected')).toBe('true');
  });
  const more = (name = 'More') => fireEvent.click(screen.getByRole('button', { name }));

  // each place's settings, under headings that say what they change; one with nothing under it is left out
  const headings = () => within(screen.getByRole('tabpanel')).getAllByRole('heading').map((h) => h.textContent);
  it('every tab: headings that say what they change', async () => {
    open('/cd-shelf');
    await fireEvent.click(gear());
    expect(headings()).toEqual(['The case', 'The room', 'Light', 'Movement', 'Drawing']);
    await tab('Home');
    expect(headings()).toEqual(['Home page', 'Covers', 'How they open', 'Columns', 'Library on the left']);
    await tab('Turntable');
    expect(headings()).toEqual(['Full screen', 'Canvas video', 'The record', 'The sound', 'The turntable']);
    await tab('Colours');
    expect(headings()).toEqual(['The room’s colours', 'With the album', 'Themes', 'Plain', 'Yours']);
    await tab('Player');
    expect(headings()).toEqual(['The panel on the right', 'How you listen']);
    await tab('Help');
    expect(headings()).toEqual(['If something’s wrong', 'Start over', 'Shortcuts']);
  });

  /** the heading a setting (found by its name) sits under, on the tab open */
  const under = (el: HTMLElement) => el.closest('section')?.querySelector('h4')?.textContent;
  const group = (name: string) => screen.getByRole('radiogroup', { name });
  const toggle = (name: string) => screen.getByRole('switch', { name });
  it('every setting is in its place, the seldom touched behind More', async () => {
    open('/cd-shelf');
    const { setLibrary } = await import('../src/lib/settings.svelte');
    setLibrary(true);
    await fireEvent.click(gear());
    for (const g of ['Case size', 'Case plastic']) expect(under(group(g))).toBe('The case');
    for (const g of ['Wood', 'Wall', 'Lyrics on the whiteboard']) expect(under(group(g))).toBe('The room');
    expect(under(toggle('Star glints on the case'))).toBe('The case');
    for (const s of ['Light follows the time of day', 'A lamp follows the pointer', 'Dust in the light']) expect(under(toggle(s))).toBe('Light');
    expect(under(group('Speed'))).toBe('Movement');
    expect(under(toggle('Sway'))).toBe('Movement');
    expect(under(toggle('Dividers'))).toBe('The room');
    expect(under(toggle('The TV corner'))).toBe('The room');
    await tab('Colours');
    expect(under(group('Look'))).toBe('The room’s colours');
    await tab('Turntable');
    for (const g of ['Pressing', 'Glow']) expect(under(group(g))).toBe('The record');
    for (const g of ['Sleeve', 'Tonearm', 'Base']) expect(under(group(g))).toBe('The turntable');
    expect(screen.queryByRole('radiogroup', { name: 'Label' })).toBeNull();
    await more();
    for (const g of ['Label', 'Singles', 'Tilt']) expect(group(g)).toBeTruthy();
    await tab('Player');
    expect(under(group('Spotify opens in'))).toBe('How you listen');
    await tab('Home');
    for (const s of ['Show it', 'Slide out of the way', 'Folders']) expect(under(toggle(s))).toBe('Library on the left');
    expect(under(screen.getByRole('slider', { name: 'Playlists per row' }))).toBe('Covers');
    expect(under(group('Names'))).toBe('Covers');
    expect(under(toggle('Play counts on the covers'))).toBe('Covers');
    expect(under(group('An album opens'))).toBe('How they open');
    expect(screen.queryByRole('switch', { name: 'Playlists by owner' })).toBeNull();
    await more();
    for (const s of ['Playlists by owner', 'A playlist for each season', 'Keep a note of my plays']) expect(toggle(s)).toBeTruthy();
    setLibrary(false);
  });

  it("with Spotify's own Home, what only nibify's Home does isn't there", async () => {
    open();
    const { setHome } = await import('../src/lib/settings.svelte');
    await fireEvent.click(gear());
    expect(screen.getByRole('slider', { name: 'Playlists per row' })).toBeTruthy();
    setHome('spotify');
    flushSync();
    expect(screen.queryByRole('slider', { name: 'Playlists per row' })).toBeNull();
    for (const g of ['Names', 'An album opens']) expect(screen.queryByRole('radiogroup', { name: g })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Show it' })).toBeNull();
    await more();
    expect(screen.queryByRole('switch', { name: 'Playlists by owner' })).toBeNull();
    expect(toggle('A playlist for each season')).toBeTruthy();
    setHome('nibify');
    flushSync();
    expect(group('An album opens')).toBeTruthy();
  });

  it('the library: only its own switch until it is on', async () => {
    open();
    await fireEvent.click(gear());
    await tab('Home');
    expect(screen.queryByRole('switch', { name: 'Folders' })).toBeNull();
    await fireEvent.click(toggle('Show it'));
    expect(saved().library).toBe(true);
    expect(toggle('Folders')).toBeTruthy();
    await fireEvent.click(toggle('Show it'));
  });

  it('the library: a switch to have it slide out of the way, shown with the library on, kept, and marking the page while on', async () => {
    open();
    const { setLibrary, loadSettings } = await import('../src/lib/settings.svelte');
    const { startLibrary } = await import('../src/library.svelte');
    const stopLibrary = startLibrary(createFakeSpotify());
    await fireEvent.click(gear());
    await tab('Home');
    expect(screen.queryByRole('switch', { name: 'Slide out of the way' })).toBeNull();
    setLibrary(true);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Slide out of the way' })).toBeTruthy());
    const dynamic = screen.getByRole('switch', { name: 'Slide out of the way' });
    expect(dynamic.getAttribute('aria-checked')).toBe('false');
    expect(under(dynamic)).toBe('Library on the left');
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

  it('what is gone from it (Lite mode, and two of the library\'s) is nowhere, and one saved before does nothing', async () => {
    open();
    localStorage.setItem('nibify:settings', JSON.stringify({ lite: true, autoCollapse: true, likedSongs: false }));
    const { loadSettings } = await import('../src/lib/settings.svelte');
    for (const gone of ['lite', 'autoCollapse', 'likedSongs']) expect(loadSettings()).not.toHaveProperty(gone);
    await fireEvent.click(gear());
    for (const name of ['Home', 'Turntable', 'Colours', 'Player', 'Help']) {
      await tab(name);
      if (name === 'Home' || name === 'Turntable') await more();
      expect(screen.queryByRole('switch', { name: /Lite mode|Liked Songs|Collapse/ })).toBeNull();
    }
  });

  it('the turntable is shown as it is set, beside the choices, over full screen too, which Settings covers', async () => {
    const spotify = open();
    spotify.play([{ ...fakeTrack('One', 'spotify:album:a'), coverUrl: 'https://i.scdn.co/image/one' }], 'spotify:album:a');
    await fireEvent.click(gear());
    await tab('Turntable');
    const preview = screen.getByRole('group', { name: 'Preview' });
    expect(preview.querySelector('.deck .vinyl')).toBeTruthy();
    await pick('Pressing', 'Ink');
    expect(preview.querySelector('.deck .vinyl')!.getAttribute('data-press')).toBe('ink');
    // (a single is shown as one just as it's picked, whatever is on)
    expect(preview.querySelector('.slv')!.getAttribute('data-size')).toBe('lp');
    await more();
    await pick('Singles', 'As a 45');
    await waitFor(() => expect(preview.querySelector('.slv')!.getAttribute('data-size')).toBe('45'));
    await pick('Singles', 'As an LP');
    await pick('Pressing', 'Shuffle');
    await fireEvent.click(gear());
    document.body.classList.add('nib-full');
    await fireEvent.click(gear());
    await tab('Turntable');
    expect(screen.getByRole('group', { name: 'Preview' }).querySelector('.deck .vinyl')).toBeTruthy();
    document.body.classList.remove('nib-full');
  });

  it('nothing playing: a blank record to judge by', async () => {
    open();
    await fireEvent.click(gear());
    await tab('Turntable');
    expect(screen.getByRole('group', { name: 'Preview' }).querySelector('.deck .vinyl')).toBeTruthy();
    expect(screen.getByText(/Play something/)).toBeTruthy();
  });

  it('Help: a report is of the window without the panel', async () => {
    open();
    const b = document.body.appendChild(document.createElement('button'));
    b.id = 'nibify-dev-report';
    let panel: Element | null = b;
    b.addEventListener('click', () => (panel = document.getElementById('nibify-settings-panel')));
    await fireEvent.click(gear());
    await tab('Help');
    await fireEvent.click(screen.getByRole('button', { name: 'Copy a report' }));
    await waitFor(() => expect(panel).toBeNull());
    b.remove();
  });

  const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: group === 'Look' ? new RegExp(`^${name}`) : name }));

  describe('Look: Album, Spotify, or one of your own', () => {
    it('Album and Spotify set the whole look; the parts show only in a theme of your own', async () => {
      open();
      await fireEvent.click(gear());
      await tab('Colours');
      await pick('Look', 'Spotify');
      expect(saved()).toMatchObject({ look: 'spotify', background: 'spotify', accent: 'spotify', scheme: 'auto', coverGlow: false });
      // (light or dark: under every look, and kept from one to the next)
      await pick('Brightness', 'Always dark');
      expect(screen.queryByRole('radiogroup', { name: 'Room colour' })).toBeNull();
      await pick('Look', 'Nibify');
      expect(saved()).toMatchObject({ look: 'album', background: 'album', accent: 'album', scheme: 'dark', coverGlow: true, coverStrength: 'full' });
      await fireEvent.click(screen.getByRole('button', { name: /^Build your own/ }));
      // (Custom starts from the look you had)
      expect(saved()).toMatchObject({ look: 'custom', background: 'album' });
      await pick('Room colour', 'Spotify black');
      await pick('Brightness', 'Always light');
      await pick('Accent colour', 'Spotify green');
      await fireEvent.click(screen.getByRole('tab', { name: 'Background' }));
      await pick('Album cover behind', 'Soft');
      expect(saved()).toMatchObject({ background: 'spotify', scheme: 'light', coverGlow: true, coverStrength: 'faint', accent: 'spotify' });
      await pick('Album cover behind', 'Off');
      expect(saved().coverGlow).toBe(false);
    });

    it('"Pick…" shows a colour well, and what is picked there is kept', async () => {
      open();
      await fireEvent.click(gear());
      await tab('Colours');
      await fireEvent.click(screen.getByRole('button', { name: /^Build your own/ }));
      expect(screen.queryByLabelText('Pick the background colour')).toBeNull();
      await pick('Room colour', 'Pick…');
      await fireEvent.input(screen.getByLabelText('Pick the background colour'), { target: { value: '#123456' } });
      await pick('Accent colour', 'Pick…');
      await fireEvent.input(screen.getByLabelText('Pick the accent colour'), { target: { value: '#ff8800' } });
      expect(saved()).toMatchObject({ background: 'custom', backgroundColour: '#123456', accent: 'custom', accentColour: '#ff8800' });
    });

    it('a theme of your own: parts of others, undone, named, copied, deleted and put back; kept while another look is on', async () => {
      const { settings } = await import('../src/lib/settings.svelte');
      Object.assign(settings, { look: 'album', own: [], ownNow: null });
      open();
      await fireEvent.click(gear());
      await tab('Colours');
      await pick('Look', 'Noir');
      await fireEvent.click(screen.getByRole('button', { name: /^Build your own/ }));
      expect(saved()).toMatchObject({ look: 'custom', design: { colours: 'noir', behind: 'noir', parts: { letters: 'noir' } }, own: [{ name: 'My theme' }] });
      await fireEvent.click(screen.getByRole('tab', { name: 'Covers' }));
      await pick('Covers', 'Paper');
      await fireEvent.input(screen.getByRole('slider', { name: 'Corners' }), { target: { value: '22' } });
      expect(saved().own[0].design).toMatchObject({ parts: { covers: 'paper', letters: 'noir' }, dials: { coverRound: 22 } });
      expect(document.querySelector('style.nibify-made')).toBeNull(); // (the room isn't started here)
      await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(saved().design.dials.coverRound).toBeNull();
      const name = screen.getByLabelText('The theme’s name');
      await fireEvent.change(name, { target: { value: 'Late' } });
      await fireEvent.click(screen.getByRole('button', { name: 'All themes' }));
      await pick('Look', 'Spotify');
      expect(saved()).toMatchObject({ look: 'spotify', own: [{ name: 'Late', design: { parts: { covers: 'paper' } } }] });
      await pick('Look', 'Late');
      expect(saved()).toMatchObject({ look: 'custom', design: { parts: { covers: 'paper' } } });
      await fireEvent.click(screen.getByRole('button', { name: 'Edit this theme' }));
      await fireEvent.click(screen.getByRole('button', { name: 'More' }));
      const { toCode } = await import('../src/lib/design');
      const code = toCode(saved().own[0]);
      await fireEvent.click(screen.getByRole('button', { name: 'Paste' }));
      await fireEvent.input(screen.getByLabelText('A copied theme'), { target: { value: 'no such' } });
      expect(saved().own).toHaveLength(1);
      await fireEvent.input(screen.getByLabelText('A copied theme'), { target: { value: code } });
      expect(saved().own.map((o: { name: string }) => o.name)).toEqual(['Late', 'Late 2']);
      await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(saved()).toMatchObject({ look: 'custom', own: [{ name: 'Late' }] });
      await fireEvent.click(document.querySelector('.nib-undo button')!);
      expect(saved().own).toHaveLength(2);
      await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(saved()).toMatchObject({ look: 'album', own: [], background: 'album', coverGlow: true });
    });

    it('each theme’s own settings are in the row under its card, and lead to the builder', async () => {
      const { settings } = await import('../src/lib/settings.svelte');
      Object.assign(settings, { look: 'album', own: [], ownNow: null });
      open();
      await fireEvent.click(gear());
      await tab('Colours');
      const has = (name: string) => {
        const box = screen.getByRole('group', { name: `${name}: settings` });
        expect(box.previousElementSibling!.textContent).toContain(name);
        return [...within(box).queryAllByRole('radiogroup'), ...within(box).queryAllByRole('switch')].map((el) => el.getAttribute('aria-label') ?? el.textContent!.trim().split('What')[0]);
      };
      expect(has('Nibify')).toEqual(['Brightness', 'An album or playlist you open', 'Blur', expect.stringContaining('')]);
      await pick('Look', 'Tide');
      expect(has('Tide')).toHaveLength(2);
      await pick('Look', 'Ink');
      expect(has('Ink')).toEqual(['Brightness']);
      expect(screen.getAllByRole('group', { name: /: settings$/ })).toHaveLength(1);
      await fireEvent.click(screen.getByRole('button', { name: 'Make it your own' }));
      expect(saved()).toMatchObject({ look: 'custom', design: { colours: 'ink' } });
      expect(screen.queryByRole('radiogroup', { name: 'Look' })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'All themes' }));
      await fireEvent.click(document.activeElement!);
      expect(has('My theme')).toEqual(['Brightness']);
    });

    it('← → move between the looks', async () => {
      open();
      await fireEvent.click(gear());
      await tab('Colours');
      await pick('Look', 'Nibify');
      await fireEvent.keyDown(within(screen.getByRole('radiogroup', { name: 'Look' })).getByRole('radio', { name: /Nibify/ }), { key: 'ArrowRight' });
      expect(saved().look).toBe('glass');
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
      expect(screen.queryByRole('radiogroup', { name: 'What can be locked' })).toBeNull();
      await pick('Spotify opens in', 'Intentional');
      await pick('Locking an album', 'Stays where you are');
      expect(saved()).toMatchObject({ startMode: 'intentional', lockFullScreen: false });
    });
  });

  describe('Record: the turntable base; Player: what each place says', () => {
    it('shows the base kept, and a choice is kept', async () => {
      open();
      localStorage.setItem('nibify:settings', JSON.stringify({ deck: 'white' }));
      const { loadSettings, setDeck } = await import('../src/lib/settings.svelte');
      setDeck(loadSettings().deck);
      await fireEvent.click(gear());
      await tab('Turntable');
      const base = screen.getByRole('radiogroup', { name: 'Base' });
      expect(within(base).getAllByRole('radio').map((r) => r.textContent)).toEqual(['None', 'Walnut', 'Oak', 'Rosewood', 'Black', 'White', 'Aluminium', 'Smoked', 'Album']);
      expect(within(base).getByRole('radio', { name: 'White' }).getAttribute('aria-checked')).toBe('true');
      await pick('Base', 'Black');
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
      // (the only one there is, whichever was kept)
      expect(loadSettings().player).toBe('modified');
    });

    it('Player has no choice of player, and the Canvas videos and Turntable switches, kept', async () => {
      open();
      await fireEvent.click(gear());
      await tab('Player');
      expect(screen.queryByRole('radiogroup', { name: 'The player is in' })).toBeNull();
      const canvas = screen.getByRole('switch', { name: 'Canvas videos' });
      expect(canvas.getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(canvas);
      expect(saved().canvasVideo).toBe(false);
      await fireEvent.click(canvas);
      expect(saved().canvasVideo).toBe(true);
      const turntable = screen.getByRole('switch', { name: 'Turntable' });
      expect(turntable.getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(turntable);
      expect(saved().panelTurntable).toBe(false);
      await fireEvent.click(turntable);
    });
  });

  describe("2D: compact's settings, in Spotify's storage", () => {
    it('shows them as they are, and a switch writes them back and tells the 2D view', async () => {
      const spotify = open();
      const told = vi.fn();
      window.addEventListener('accueil:settings', told);
      await fireEvent.click(gear());
      await tab('Home');
      await more();
      const plays = screen.getByRole('switch', { name: 'Play counts on the covers' });
      expect(plays.getAttribute('aria-checked')).toBe('false');
      expect(screen.getByRole('switch', { name: 'A playlist for each season' }).getAttribute('aria-checked')).toBe('true');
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
      await tab('Home');
      await fireEvent.input(screen.getByRole('slider', { name: 'Playlists per row' }), { target: { value: '6' } });
      expect(screen.getByText('6')).toBeTruthy();
      await pick('Names', 'On hover');
      await pick('An album opens', 'Nibify’s sleeve');
      expect(screen.getByText(/cover and songs fill the view/)).toBeTruthy();
      expect(saved()).toMatchObject({ perRow: 6, labels: 'hover', albumOpens: 'sleeve' });
      await fireEvent.click(screen.getByRole('button', { name: 'Playlists: Auto, as many as fit' }));
      expect(saved().perRow).toBe(0);
      // (a playlist opens as an album does, until the link between them is let go)
      expect(saved().listOpens).toBe('sleeve');
      const lists = screen.getByRole('radiogroup', { name: 'A playlist opens' });
      await fireEvent.click(lists.parentElement!.parentElement!.querySelector('[aria-label="Keep playlists and albums the same"]')!);
      await pick('A playlist opens', 'Drop-down');
      expect(saved()).toMatchObject({ albumOpens: 'sleeve', listOpens: 'drop', opensLinked: false });
      expect(screen.getByText('Its songs open under its row.')).toBeTruthy();
    });

    it("leaves out the library sidebar, which Nibify always hides, and the 2D view's own update check", async () => {
      open();
      await fireEvent.click(gear());
      await tab('Home');
      expect(screen.queryByRole('switch', { name: /sidebar|panel/i })).toBeNull();
      expect(screen.queryByRole('switch', { name: /update/i })).toBeNull();
    });
  });

  describe("3D: the shelf's settings, in localStorage", () => {
    it('a choice and a switch are written and sent to the shelf live', async () => {
      open('/cd-shelf');
      localStorage.setItem('cd-shelf:settings', JSON.stringify({ pins: ['spotify:album:a'], dust: false }));
      const told: unknown[] = [];
      const listen = (e: Event) => told.push((e as CustomEvent).detail);
      window.addEventListener('cd-shelf:settings', listen);
      await fireEvent.click(gear());
      await tab('3D shelf');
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
      open('/cd-shelf');
      localStorage.setItem('cd-shelf:quality', 'medium');
      const told: unknown[] = [];
      const listen = (e: Event) => told.push((e as CustomEvent).detail);
      window.addEventListener('cd-shelf:quality', listen);
      await fireEvent.click(gear());
      await tab('3D shelf');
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
      open('/cd-shelf');
      await fireEvent.click(gear());
      await tab('3D shelf');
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
      await fireEvent.click(screen.getByRole('button', { name: /Language, diagnostics/ }));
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
