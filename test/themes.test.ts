// The ready-made looks (src/lib/themes.ts) and the setup as nibify first starts (src/lib/setup.svelte.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { composite, contrast, overCover } from '../src/lib/ground';
import { chosenTone, roomFor, roomSettings, dressIn, groundOfLook, startRoom } from '../src/lib/room.svelte';
import { loadSettings, setHome, setLook, settings } from '../src/lib/settings.svelte';
import { closeSetup, openSetup, setup, startSetup } from '../src/lib/setup.svelte';
import { flecks, MATERIAL, MOST, TILE, tileOf } from '../src/lib/textures';
import { THEME_NAMES, THEMES } from '../src/lib/themes';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const root = document.documentElement;
beforeEach(() => {
  localStorage.clear();
  setLook('album');
});

describe('themes', () => {
  it('nibify comes with its own, going by the album', () => {
    localStorage.clear();
    expect(loadSettings().look).toBe('album');
  });

  it.each(THEME_NAMES.flatMap((n) => (['dark', 'light'] as const).map((s) => [n, s] as const)))('%s, %s: every text reads on it, with what is painted behind it', (name, how) => {
    const g = groundOfLook(name, how)!;
    expect(g.scheme).toBe(how);
    const { shows } = THEMES[name][how];
    const { muted, veil } = shows ? overCover(g, shows, 0.45) : { ...g, veil: 0 };
    expect(veil).toBeLessThan(0.9);
    for (const c of shows ?? [g.ground]) {
      const back = composite(g.ground, veil, c);
      expect(contrast(g.ink, back)).toBeGreaterThan(7);
      expect(contrast(muted, back)).toBeGreaterThan(4.5);
    }
    expect(contrast(g.onAccent, g.accent)).toBeGreaterThan(4.5);
  });

  it.each(['dark', 'light'] as const)('Spotify’s, %s: its own colours as they are, and they read', (how) => {
    const g = groundOfLook('spotify', how)!;
    setLook('spotify');
    expect(roomFor(chosenTone(null, { ...roomSettings, scheme: how }), how, roomSettings)).toEqual(g);
    if (how === 'dark') expect([g.ground, g.accent, g.muted]).toEqual(['#121212', '#1ed760', '#b3b3b3']);
    for (const [a, b] of [[g.ink, g.raised], [g.muted, g.ground], [g.accent, g.ground], [g.onAccent, g.accent]] as const) expect(contrast(a, b)).toBeGreaterThan(4.5);
  });

  it.each(THEME_NAMES)('%s: held light or dark, it is still itself, in its other version', (name) => {
    setLook(name);
    for (const how of ['dark', 'light'] as const) expect(roomFor(chosenTone(null, { ...roomSettings, scheme: how }), how, roomSettings)).toEqual(groundOfLook(name, how));
  });

  it.each(THEME_NAMES)('%s: Automatic is the theme as it is made', (name) => {
    const was = roomSettings.scheme;
    setLook(name);
    expect(roomSettings.scheme).toBe('auto');
    expect(roomFor(chosenTone(null, roomSettings), 'auto', roomSettings)).toEqual(groundOfLook(name));
    setLook('album');
    roomSettings.scheme = was;
  });

  it('colours the room whatever plays, is kept, and leaves nothing behind', () => {
    const spotify = createFakeSpotify();
    const stop = startRoom(spotify, { colours: async () => null });
    setLook('forest');
    flushSync();
    expect(root.style.getPropertyValue('--nib-room')).toBe(groundOfLook('forest')!.ground);
    expect(root.style.getPropertyValue('--nib-cover')).toBe(THEMES.forest.dark.backdrop);
    expect(loadSettings()).toMatchObject({ look: 'forest', backgroundColour: THEMES.forest.dark.ground, coverGlow: false });
    spotify.play([fakeTrack('A', 'spotify:album:x')], 'spotify:album:x', 0);
    flushSync();
    expect(root.style.getPropertyValue('--nib-room')).toBe(groundOfLook('forest')!.ground);
    setLook('album');
    flushSync();
    expect(root.style.getPropertyValue('--nib-cover')).toBe('');
    stop();
  });
});

describe('what they are made of', () => {
  it.each([...new Set(Object.values(MATERIAL))])('%s: runs on into itself, and stays under the text', (m) => {
    const n = TILE[m];
    const f = flecks(m);
    // (the step over the edge is like any other step, across and down)
    const step = (a: (i: number) => number, b: (i: number) => number) => Array.from({ length: n }, (_, i) => Math.abs(f[a(i)]! - f[b(i)]!)).reduce((x, y) => x + y, 0) / n;
    const usual = (d: 'x' | 'y') => [0.2, 0.4, 0.6, 0.8].map((s) => Math.round((s * n) / 4) * 4 - 1).map((k) => (d === 'x' ? step((i) => i * n + k, (i) => i * n + k + 1) : step((i) => k * n + i, (i) => (k + 1) * n + i)));
    expect(step((i) => i * n + n - 1, (i) => i * n)).toBeLessThan(Math.max(...usual('x')) * 2 + 0.02);
    expect(step((i) => (n - 1) * n + i, (i) => i)).toBeLessThan(Math.max(...usual('y')) * 2 + 0.02);
    const alphas = tileOf(m).filter((_, i) => i % 4 === 3);
    const strong = alphas.reduce((k, a) => k + (a > (MOST + 0.01) * 255 ? 1 : 0), 0);
    expect(strong / alphas.length).toBeLessThan(m === 'stars' ? 0.002 : 1e-9);
    expect(alphas.some((a) => a > 0)).toBe(true);
  });
});

it('a record that is open changes with the look', async () => {
  const stop = startRoom(createFakeSpotify(), { colours: async () => null });
  flushSync();
  const el = document.body.appendChild(document.createElement('div'));
  dressIn(el, 'spotify:album:open', 'data:image/png;base64,x');
  for (const look of ['forest', 'paper'] as const) {
    setLook(look);
    flushSync();
    await waitFor(() => expect(el.style.getPropertyValue('--nib-room')).toBe(groundOfLook(look)!.ground));
  }
  el.remove();
  stop();
});

describe('a page in a painted theme', () => {
  it('has the light of its own cover: Aurora its accent too; a slow cover comes after, over the theme’s own', async () => {
    const { ownRoom, roomSettings } = await import('../src/lib/room.svelte');
    const { setLook } = await import('../src/lib/settings.svelte');
    const was = roomSettings.look;
    const look = { tone: { main: '#402060', accent: '#c060e0', light: 0.3 }, palette: null };
    setLook('midnight');
    const plain = (await ownRoom('pic:a', async () => null))!;
    const own = (await ownRoom('pic:a', async () => look))!;
    expect(own.vars['--nib-brass']).not.toBe(plain.vars['--nib-brass']);
    let come = (_: typeof look) => {};
    const late = vi.fn();
    const first = (await ownRoom('pic:b', () => new Promise((done) => (come = done)), late))!;
    expect(first.vars).toEqual(plain.vars);
    expect(late).not.toHaveBeenCalled();
    come(look);
    await vi.waitFor(() => expect(late.mock.lastCall?.[0].vars).toEqual(own.vars));
    setLook(was);
  });
});

describe('the setup', () => {
  it('comes by itself the first time only', () => {
    vi.useFakeTimers();
    let stop = startSetup(createFakeSpotify());
    expect(setup.open).toBe(false);
    vi.advanceTimersByTime(3000);
    flushSync();
    expect(screen.getByRole('dialog', { name: 'Set nibify up' })).toBeTruthy();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    flushSync();
    expect(screen.queryByRole('dialog')).toBeNull();
    stop();
    stop = startSetup(createFakeSpotify());
    vi.advanceTimersByTime(3000);
    expect(setup.open).toBe(false);
    stop();
    vi.useRealTimers();
  });

  it('shows an album opening on Home as it is set, and plays nothing', async () => {
    localStorage.setItem('nibify:setup', '1');
    const songs = ['A', 'B'].map((n) => fakeTrack(n, 'spotify:album:x'));
    const spotify = createFakeSpotify();
    spotify.play(songs, 'spotify:album:x', 0);
    const touched = (['play', 'playAlbum'] as const).filter((k) => k in spotify).map((k) => vi.spyOn(spotify, k as 'playAlbum'));
    const stop = startSetup(spotify);
    openSetup();
    flushSync();
    await fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    const home = () => document.querySelector<HTMLElement>('.home')!;
    expect(home().querySelectorAll('.tile')).toHaveLength(7);
    expect(home().querySelector('.open')).toBeNull();
    await waitFor(() => expect(home().querySelector('.open strong')).toBeTruthy());
    for (const [name, opens] of [['Nibify’s sleeve', 'sleeve'], ['Spotify’s page', 'pull'], ['Drop-down', 'drop']] as const) {
      await fireEvent.click(within(screen.getByRole('radiogroup', { name: 'An album opens' })).getByRole('radio', { name }));
      expect(home().dataset.opens).toBe(opens);
      await waitFor(() => expect(home().querySelector('.open')).toBeTruthy());
    }
    await fireEvent.click(home().querySelectorAll('.tile')[0]!);
    await waitFor(() => expect(home().querySelector('.open strong')?.textContent).toBe(songs[0]!.album.name));
    expect(touched.flatMap((t) => t.mock.calls)).toEqual([]);
    stop();
  });

  it('goes through the steps, each choice there and then, and nothing changes that isn’t picked', async () => {
    localStorage.setItem('nibify:setup', '1');
    const stop = startSetup(createFakeSpotify());
    const before = { ...settings };
    openSetup();
    flushSync();
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    for (const heading of ['Your records on Home', 'Build your turntable', 'How you like to listen', 'That’s it']) {
      await next();
      expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    }
    expect({ ...settings }).toEqual(before);
    await fireEvent.click(screen.getByRole('button', { name: 'Colours' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Aurora/ }));
    expect(settings.look).toBe('midnight');
    await fireEvent.click(screen.getByRole('button', { name: 'Ready' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Start listening' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(settings.look).toBe('midnight');
    stop();
  });

  it('with Spotify’s Home it asks and tells nothing about nibify’s', async () => {
    const stop = startSetup(createFakeSpotify());
    setHome('spotify');
    openSetup();
    flushSync();
    await fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.queryByRole('radiogroup', { name: 'An album opens' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Names' })).toBeNull();
    await new Promise((done) => setTimeout(done, 1200));
    expect(document.querySelector('.home .open')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Ready' }));
    expect(screen.queryByText('Pin what you love')).toBeNull();
    setHome('nibify');
    flushSync();
    expect(screen.getByText('Pin what you love')).toBeTruthy();
    closeSetup();
    stop();
  });
});

it('nothing tells you to update from compact’s own repository, which would undo nibify', () => {
  const at = join(__dirname, '../vendor/spicetify-compact/spicetify');
  for (const f of ['CustomApps/accueil/index.js', 'Extensions/accueil-core.js']) {
    const code = readFileSync(join(at, f), 'utf8');
    expect(code).not.toMatch(/github(usercontent)?\.com\/Simon-Gaspar/);
    expect(code).not.toMatch(/h\((Health|Update)Banner/);
  }
});
