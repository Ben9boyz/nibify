// The record pressing (#11): Tune the room's Pressing and Label, nibify-old's Vinyl `press` and `labelStyle`. One
// choice for every record that plays: the sidebar's, the bottom bar's and the full-screen turntable's; remembered.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { openFullScreen, startFullScreen } from '../src/lib/fullscreen';
import { loadSettings, setLabelStyle, setPress } from '../src/lib/settings.svelte';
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
  localStorage.clear();
  setPress('glass');
  setLabelStyle('ring');
  localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = '';
});

describe('the record pressing', () => {
  it('is stained glass with the name round the label until chosen, and a broken setting falls back to that', () => {
    expect(loadSettings()).toMatchObject({ press: 'glass', labelStyle: 'ring' });
    localStorage.setItem('nibify:settings', JSON.stringify({ press: 'vinyl', labelStyle: 7 }));
    expect(loadSettings()).toMatchObject({ press: 'glass', labelStyle: 'ring' });
  });

  it('is chosen in Tune the room, each pressing shown as a small record, and remembered', async () => {
    render(SettingsButton, { spotify: playing() });
    await fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await fireEvent.click(screen.getByRole('tab', { name: 'Record' }));
    const pressing = within(screen.getByRole('radiogroup', { name: 'Pressing' }));
    const names = ['Stained glass', 'Tinted clear', 'Solid', 'Marbled', 'Black', 'Translucent', 'Splatter', 'Halo', 'Swirl', 'Glow', 'Ink'];
    expect(pressing.getAllByRole('radio').map((b) => b.textContent?.trim())).toEqual(names);
    // each chip carries its own pressing, so you see it before choosing it
    expect(pressing.getAllByRole('radio').map((b) => b.querySelector('.vinyl')?.getAttribute('data-press'))).toEqual(['glass', 'clear', 'solid', 'marble', 'black', 'translucent', 'splatter', 'halo', 'swirl', 'glow', 'ink']);
    expect(pressing.getByRole('radio', { name: 'Stained glass' }).getAttribute('aria-checked')).toBe('true');

    await fireEvent.click(pressing.getByRole('radio', { name: 'Marbled' }));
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

  it("presses the bottom bar's record the same way", () => {
    setPress('clear');
    render(BarRecord, { spotify: playing() });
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
});
