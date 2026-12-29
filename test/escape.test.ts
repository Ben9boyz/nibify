// Esc closes what's on top, one thing for each press: what lies under Settings or the video listens from before they open.
import { fireEvent, render, screen } from '@testing-library/svelte';
import SettingsButton from '../src/parts/SettingsButton.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

/** an open album, as twod/drop.ts and lib/sleeve.ts hear Esc: on the window from the start, unless it was used */
const under = vi.fn();
const heard = (e: KeyboardEvent) => void (e.key === 'Escape' && !e.defaultPrevented && under());
const esc = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  under.mockClear();
  window.addEventListener('keydown', heard);
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  render(SettingsButton, { spotify: createFakeSpotify() });
});
afterEach(() => {
  window.removeEventListener('keydown', heard);
  vi.unstubAllGlobals();
});

it('Settings over an open album: Settings closes, the album at the next press', async () => {
  await press('Settings');
  await esc();
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
  expect(under).not.toHaveBeenCalled();
  await esc();
  expect(under).toHaveBeenCalledTimes(1);
});

it('the video over an open album, Settings over the video: from the top, one at a time', async () => {
  await press('TAKANAKA');
  await press('Settings');
  await esc();
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
  expect(screen.queryByText(/Finding a server/)).not.toBeNull();
  await esc();
  expect(screen.queryByText(/Finding a server/)).toBeNull();
  expect(under).not.toHaveBeenCalled();
});
