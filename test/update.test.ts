// "Update nibify" (src/lib/update.svelte.ts, src/parts/UpdateButton.svelte).
import { render, waitFor } from '@testing-library/svelte';
import { newer, startUpdates, update, updateCommand } from '../src/lib/update.svelte';
import UpdateButton from '../src/parts/UpdateButton.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

const commit = (sha: string, message: string, day = '2026-12-31') => ({ sha: `${sha}${'0'.repeat(33)}`, commit: { message, committer: { date: `${day}T10:00:00Z` } } });
const MAIN = [commit('ccccccc', 'Third\n\nMore of it'), commit('bbbbbbb', 'Second', '2026-12-30'), commit('aaaaaaa', 'First', '2026-12-29')];
afterEach(() => void (update.news = []));

it('knows what main has that this one has not', () => {
  expect(newer('ccccccc, 2026-12-31', MAIN)).toEqual([]);
  expect(newer('aaaaaaa, 2026-12-29', MAIN)).toEqual(['Third', 'Second']);
  // (from long before any of these; one of its own, made after; and one that isn't known)
  expect(newer('0123456, 2026-12-01', MAIN)).toHaveLength(3);
  expect(newer('0123456, 2026-12-31', MAIN)).toEqual([]);
  expect(newer('unknown', MAIN)).toEqual([]);
});

it('is there only when there is something newer; the second press updates, with the command copied', async () => {
  const spotify = createFakeSpotify();
  const go = vi.fn();
  render(UpdateButton, { spotify, go });
  const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === name);
  expect(button('Update nibify')).toBeUndefined();
  const stop = startUpdates({ build: 'bbbbbbb, 2026-12-30', firstMs: 0, fetcher: (async () => new Response(JSON.stringify(MAIN))) as typeof fetch });
  await waitFor(() => expect(button('Update nibify')).toBeTruthy());
  button('Update nibify')!.click();
  await waitFor(() => expect([...document.querySelectorAll('.new li')].map((l) => l.textContent)).toEqual(['Third']));
  expect(go).not.toHaveBeenCalled();
  button('Update now')!.click();
  expect(go).toHaveBeenCalledWith('nibify:update');
  await waitFor(() => expect(document.querySelector('.new')!.textContent).toContain('already copied'));
  expect(spotify.copied.at(-1)).toMatch(/update\.command'$/);
  stop();
});

it('a refusal or no net leaves it as it was', async () => {
  const fetcher = vi.fn(async () => new Response('{}', { status: 403 }));
  const stop = startUpdates({ build: 'aaaaaaa, 2026-12-29', firstMs: 0, fetcher: fetcher as unknown as typeof fetch });
  await waitFor(() => expect(fetcher).toHaveBeenCalled());
  expect(update.news).toEqual([]);
  stop();
});

it('its command holds whatever the folder is called', () => {
  expect(updateCommand("/Users/me/it's here", true)).toBe(`bash '/Users/me/it'\\''s here/scripts/update.command'`);
  expect(updateCommand('C:\\my things\\nibify', false)).toContain('-File "C:\\my things\\nibify\\scripts\\update.ps1"');
});
