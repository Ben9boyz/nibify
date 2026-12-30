// The record pressing (#11): Tune the room's Pressing and Label, nibify-old's Vinyl `press` and `labelStyle`. One
// choice for every record that plays: the sidebar's, the bottom bar's and the full-screen turntable's; remembered.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { isDrawn, painter, paintRows, pressOf, type Drawn } from '../src/lib/pressing';
import { loadSettings, PRESSES, setBarRecord, setLabelStyle, setPress, setRandomFrom, setRecordGlow } from '../src/lib/settings.svelte';
import BarRecord from '../src/parts/BarRecord.svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import Sidebar from '../src/parts/Sidebar.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const songs = [fakeTrack('Morning', 'spotify:album:sun')];
const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);

function playing() {
  const spotify = createFakeSpotify();
  spotify.play(songs, 'spotify:album:sun', 0);
  return spotify;
}

beforeEach(() => {
  setBarRecord(true);
  localStorage.clear();
  setPress('glass');
  setRandomFrom(PRESSES);
  setRecordGlow('off');
  setLabelStyle('ring');
  localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = '';
});

/** the bar's record comes out a moment after it's clear that no turntable shows */
const recordOut = () => waitFor(() => expect(document.querySelector('.nib-bar-record .vinyl')).toBeTruthy());

describe('the record pressing', () => {
  it('is shuffled with the name round the label until chosen, and a broken setting falls back to that', () => {
    expect(loadSettings()).toMatchObject({ press: 'random', labelStyle: 'ring' });
    localStorage.setItem('nibify:settings', JSON.stringify({ press: 'vinyl', labelStyle: 7 }));
    expect(loadSettings()).toMatchObject({ press: 'random', labelStyle: 'ring' });
  });

  it('stained glass saved as the old default gives way to shuffle; picked, or any other, it stays', () => {
    const load = (v: object) => (localStorage.setItem('nibify:settings', JSON.stringify(v)), loadSettings().press);
    expect(load({ press: 'glass' })).toBe('random');
    expect(load({ press: 'marble' })).toBe('marble');
    localStorage.clear();
    setPress('glass');
    expect(loadSettings().press).toBe('glass');
  });

  it('is chosen in Tune the room, each pressing shown as a small record, and remembered', async () => {
    render(SettingsButton, { spotify: playing() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Turntable' }));
    const pressing = within(screen.getByRole('radiogroup', { name: 'Pressing' }));
    const names = ['Stained glass', 'Tinted clear', 'Solid', 'Marbled', 'Black', 'Translucent', 'Splatter', 'Halo', 'Swirl', 'Glow', 'Ink', 'Galaxy', 'Sunburst', 'Split', 'Smoke', 'Agate', 'Picture disc', 'Shuffle'];
    expect(pressing.getAllByRole('radio').map((b) => b.textContent?.trim())).toEqual(names);
    // each chip carries its own pressing, so you see it before choosing it
    expect(pressing.getAllByRole('radio').map((b) => b.querySelector('.vinyl')?.getAttribute('data-press'))).toEqual(['glass', 'clear', 'solid', 'marble', 'black', 'translucent', 'splatter', 'halo', 'swirl', 'glow', 'ink', 'galaxy', 'burst', 'split', 'smoke', 'agate', 'picture', undefined]);
    expect(pressing.getByRole('radio', { name: 'Stained glass' }).getAttribute('aria-checked')).toBe('true');

    await fireEvent.click(pressing.getByRole('radio', { name: 'Marbled' }));
    await fireEvent.click(screen.getByRole('button', { name: 'More' }));
    await fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Label' })).getByRole('radio', { name: 'Artwork' }));
    expect(pressing.getByRole('radio', { name: 'Marbled' }).getAttribute('aria-checked')).toBe('true');
    expect(saved()).toMatchObject({ press: 'marble', labelStyle: 'art' });
    expect(loadSettings()).toMatchObject({ press: 'marble', labelStyle: 'art' });
  });

  it("turns the sidebar's record, at once", () => {
    render(Sidebar, { spotify: playing(), tickMs: 10 });
    const record = () => document.querySelector('.vinyl')!;
    expect(record().getAttribute('data-press')).toBe('glass');
    setPress('solid');
    setLabelStyle('art');
    flushSync();
    expect(record().getAttribute('data-press')).toBe('solid');
    expect(record().getAttribute('data-label')).toBe('art');
  });

  it("presses the bottom bar's record the same way", async () => {
    setPress('clear');
    render(BarRecord, { spotify: playing() });
    await recordOut();
    expect(document.querySelector('.vinyl')!.getAttribute('data-press')).toBe('clear');
  });

  it("presses the full-screen turntable's record the same way, and follows a change while it is open", async () => {
    setPress('black');
    setLabelStyle('art');
    const stop = startFullScreen(playing(), { tickMs: 10 });
    openFullScreen();
    const record = () => screen.getByRole('dialog', { name: 'Now playing' }).querySelector('.tt .vinyl')!;
    await waitFor(() => expect(record()).toBeTruthy());
    expect(record().getAttribute('data-press')).toBe('black');
    expect(record().getAttribute('data-label')).toBe('art');
    setPress('marble');
    flushSync();
    expect(record().getAttribute('data-press')).toBe('marble');
    stop();
  });

  it('leaves the empty turntable its black record', async () => {
    setPress('marble');
    const stop = startFullScreen(createFakeSpotify(), { tickMs: 10 });
    openFullScreen();
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Now playing' }).querySelector('.tt .vinyl')).toBeTruthy());
    expect(screen.getByRole('dialog', { name: 'Now playing' }).querySelector('.tt .vinyl')!.getAttribute('data-press')).toBe('black');
    stop();
  });

  it('Shuffle gives each album a pressing of its own, from the ticked ones, the last of which stays', async () => {
    render(SettingsButton, { spotify: playing() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Turntable' }));
    expect(screen.queryByRole('group', { name: 'Shuffle picks from' })).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: 'Shuffle' }));
    const from = within(screen.getByRole('group', { name: 'Shuffle picks from' }));
    await fireEvent.click(from.getByRole('button', { name: 'Choose…' }));
    expect(from.getAllByRole('checkbox', { checked: true })).toHaveLength(PRESSES.length);
    for (const box of from.getAllByRole('checkbox').slice(1)) await fireEvent.click(box);
    await fireEvent.click(from.getByRole('checkbox', { name: 'Stained glass' }));
    expect(loadSettings()).toMatchObject({ press: 'random', randomFrom: ['glass'] });
    await fireEvent.click(from.getByRole('checkbox', { name: 'Ink' }));
    expect(loadSettings().randomFrom).toEqual(['glass', 'ink']);
    await fireEvent.click(from.getByRole('button', { name: 'Tick all' }));
    expect(loadSettings().randomFrom).toEqual(PRESSES);
  });

  it('Shuffle: the record wears one of the ticked', async () => {
    setRandomFrom(['swirl']);
    setPress('random');
    render(BarRecord, { spotify: playing() });
    await recordOut();
    expect(document.querySelector('.vinyl')!.getAttribute('data-press')).toBe('swirl');
  });

  it('Shuffle: the record playing can be given another pressing, which it keeps until undone', async () => {
    setRandomFrom(['swirl', 'halo']);
    setPress('random');
    const spotify = createFakeSpotify();
    spotify.play([{ ...fakeTrack('One', 'spotify:album:a'), coverUrl: 'https://i.scdn.co/image/one' }], 'spotify:album:a');
    render(BarRecord, { spotify });
    await recordOut();
    const bar = document.querySelector('.vinyl')!;
    const drew = bar.getAttribute('data-press');
    render(SettingsButton, { spotify });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Turntable' }));
    const one = within(screen.getByRole('group', { name: 'The record playing now' }));
    await fireEvent.click(one.getByRole('button', { name: 'Another pressing' }));
    const other = drew === 'swirl' ? 'halo' : 'swirl';
    expect(bar.getAttribute('data-press')).toBe(other);
    expect(Object.values(loadSettings().pressFor)).toEqual([other]);
    await fireEvent.click(one.getByRole('button', { name: 'Undo' }));
    expect(bar.getAttribute('data-press')).toBe(drew);
    expect(loadSettings().pressFor).toEqual({});
    localStorage.setItem('nibify:settings', JSON.stringify({ pressFor: { a: 'tin', b: 'ink' } }));
    expect(loadSettings().pressFor).toEqual({ b: 'ink' });
  });

  it('a broken list to pick from is all of them', () => {
    localStorage.setItem('nibify:settings', JSON.stringify({ press: 'random', randomFrom: ['tin'] }));
    expect(loadSettings()).toMatchObject({ press: 'random', randomFrom: PRESSES });
  });

  it('glows only when asked, never without a record on', async () => {
    render(BarRecord, { spotify: playing() });
    await recordOut();
    expect(document.querySelector('.halo')).toBeNull();
    setRecordGlow('soft');
    flushSync();
    expect(document.querySelector('.halo')!.getAttribute('data-halo')).toBe('soft');
    expect(loadSettings().recordGlow).toBe('soft');
  });
});

it('shuffles the new pressings in too, for one who had all there were ticked, and for no one else', () => {
  const load = (s: object) => (localStorage.setItem('nibify:settings', JSON.stringify(s)), loadSettings().randomFrom);
  const once = PRESSES.slice(0, 11);
  expect(load({ randomFrom: once })).toEqual(PRESSES);
  expect(load({ randomFrom: once.slice(1) })).toEqual(once.slice(1));
  // (the new ones unticked since)
  expect(load({ randomFrom: once, pressesKnown: PRESSES.length })).toEqual(once);
});

describe('which pressing an album gets', () => {
  const covers = Array.from({ length: 600 }, (_, i) => `https://i.scdn.co/image/ab67616d0000b273${i.toString(16).padStart(24, '0')}`);

  it('is the same every time, whichever size of its cover is asked for', () => {
    for (const c of covers.slice(0, 50)) expect(pressOf(c.replace('b273', '1e02'), PRESSES)).toBe(pressOf(c, PRESSES));
  });

  it('uses them all about as often, and unticking one moves only its own albums', () => {
    const before = covers.map((c) => pressOf(c, PRESSES));
    for (const p of PRESSES) expect(before.filter((b) => b === p).length).toBeGreaterThan(15);
    const without = PRESSES.filter((p) => p !== 'ink');
    covers.forEach((c, i) => before[i] !== 'ink' && expect(pressOf(c, without)).toBe(before[i]));
  });
});

describe('a pressing drawn', () => {
  const COLOURS = ['#1d2350', '#2f7fc4', '#b9d0ff'] as [string, string, string];
  const draw = (press: Drawn, seed: number) => {
    const data = new Uint8ClampedArray(48 * 48 * 4);
    paintRows(data, 48, painter(press, COLOURS, seed), 0, 48);
    return data;
  };
  it.each(PRESSES.filter(isDrawn))('%s: the same for an album, another for the next, the label left empty', (press) => {
    const one = draw(press, 7);
    expect(draw(press, 7)).toEqual(one);
    expect(draw(press, 8)).not.toEqual(one);
    expect(one[(24 * 48 + 24) * 4 + 3]).toBe(0);
    expect(one[(24 * 48 + 4) * 4 + 3]).toBeGreaterThan(60);
  });
});

it('a picture no longer kept stays for as long as a record wears it', async () => {
  vi.resetModules();
  const urls = { n: 0, gone: [] as string[] };
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: () => `blob:${urls.n++}`, revokeObjectURL: (u: string) => urls.gone.push(u) }));
  const g = { putImageData: () => {}, createImageData: (w: number) => ({ width: w, data: new Uint8ClampedArray(w * w * 4) }) };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(g as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new Blob()));
  HTMLImageElement.prototype.decode ??= async () => {};
  const { pressingPicture, wearPicture } = await import('../src/lib/pressing');
  const draw = (name: string) => pressingPicture('solid', ['#102030', '#4080c0', '#e0f0ff'], name, 100);
  const mine = (await draw('mine'))!;
  const off = [wearPicture(mine), wearPicture(mine)];
  for (let i = 0; i < 40; i++) await draw(`other ${i}`);
  expect(urls.gone.length).toBeGreaterThan(0);
  expect(urls.gone).not.toContain(mine);
  off[0]!();
  expect(urls.gone).not.toContain(mine);
  off[1]!();
  expect(urls.gone).toContain(mine);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
