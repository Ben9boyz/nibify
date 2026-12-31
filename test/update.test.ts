// "Update nibify" (src/lib/update.svelte.ts, src/parts/UpdateButton.svelte). That the installed files then run what was fetched
// is tried on the built ones, in a browser: dev/start.cjs.
import { createHash } from 'node:crypto';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { KEPT_KEY, newer, RELEASED, startUpdates, update, updateNow, updateReport, type Kept } from '../src/lib/update.svelte';
import VersionRow from '../src/parts/VersionRow.svelte';
import UpdateButton from '../src/parts/UpdateButton.svelte';

const commit = (sha: string, message: string, day = '2026-12-31') => ({ sha: `${sha}${'0'.repeat(33)}`, commit: { message, committer: { date: `${day}T10:00:00Z` } } });
const MAIN = [commit('ddddddd', 'Built ccccccc'), commit('ccccccc', 'Third\n\nMore of it'), commit('bbbbbbb', 'Second', '2026-12-30'), commit('aaaaaaa', 'First', '2026-12-29')];
const text = (name: string) => `/* ${name} */`;
const RELEASE = { version: '1.01', build: 'ccccccc, 2026-12-31', at: 300, files: Object.fromEntries(RELEASED.map((n) => [n, createHash('sha256').update(text(n)).digest('hex')])) };
const github = (release: object = RELEASE, broken = '') =>
  vi.fn(async (url: string) => {
    if (url.includes('api.github.com')) return new Response(JSON.stringify(MAIN));
    const name = url.split('/').at(-1)!;
    expect(url).toContain(`/${MAIN[0]!.sha}/release/`);
    return new Response(name === 'release.json' ? JSON.stringify(release) : name === broken ? 'half of i' : text(name));
  });
let stop = () => {};
const start = (fetcher: unknown, build = 'bbbbbbb, 2026-12-30', at = 200) => {
  const keep = vi.fn(async (_: Kept) => {});
  stop = startUpdates({ build, at, firstMs: 0, fetcher: fetcher as typeof fetch, keep });
  return keep;
};
beforeEach(() => localStorage.clear());
afterEach(() => {
  stop();
  update.news = [];
  delete (globalThis as { nibifyRan?: unknown }).nibifyRan;
});

it('knows what main has that this one has not', () => {
  expect(newer('ccccccc, 2026-12-31', MAIN)).toEqual([]);
  expect(newer('aaaaaaa, 2026-12-29', MAIN)).toEqual(['Third', 'Second']);
  // (from long before any of these; one of its own, made after; and one that isn't known)
  expect(newer('0123456, 2026-12-01', MAIN)).toHaveLength(3);
  expect(newer('0123456, 2026-12-31', MAIN)).toEqual([]);
  expect(newer('unknown', MAIN)).toEqual([]);
});

it('fetches what is newer by itself, and only then is the button there; one press begins the window over', async () => {
  const restart = vi.fn();
  render(UpdateButton, { go: () => void updateNow(restart) });
  const button = () => document.querySelector<HTMLButtonElement>('button.update');
  expect(button()).toBeNull();
  const fetcher = github();
  const keep = start(fetcher);
  await waitFor(() => expect(button()).toBeTruthy());
  expect(button()!.textContent).toBe('Update to 1.01');
  expect(button()!.title).toContain('Third');
  expect(keep.mock.calls[0]![0]).toEqual({ build: RELEASE.build, files: Object.fromEntries(RELEASED.map((n) => [n, text(n)])) });
  expect(JSON.parse(localStorage.getItem(KEPT_KEY)!)).toEqual({ build: RELEASE.build, at: 300, tries: 0 });
  expect(restart).not.toHaveBeenCalled();
  button()!.click();
  await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
  // (kept already: not fetched again)
  expect(keep).toHaveBeenCalledTimes(1);
  stop();
  start(github(), RELEASE.build, 300);
  expect(document.querySelector('.nib-say')!.textContent).toBe(`nibify is updated to ${__NIB_VERSION__}.`);
});

it('says so when the new one could not be run here', () => {
  localStorage.setItem('nibify:updated', '1');
  (globalThis as { nibifyRan?: unknown }).nibifyRan = { by: 'installed', why: 'refused' };
  start(github());
  expect(document.querySelector('.nib-say')!.textContent).toContain('the one before it runs');
  expect(updateReport()).toContain('installed files run, refused');
});

it.each([
  ['a file that came broken', () => github(RELEASE, 'user.css'), 'user.css came broken'],
  ['a refusal', () => vi.fn(async () => new Response('{}', { status: 403 })), 'GitHub: 403'],
])('%s leaves it as it was', async (_, fetcher, why) => {
  const keep = start(fetcher());
  await waitFor(() => expect(updateReport()).toContain(why));
  expect(keep).not.toHaveBeenCalled();
  expect(update.news).toEqual([]);
  expect(localStorage.getItem(KEPT_KEY)).toBeNull();
});

it('one that never stayed up is not offered again; nor one no newer than this', async () => {
  localStorage.setItem(KEPT_KEY, JSON.stringify({ build: RELEASE.build, at: 300, tries: 3 }));
  start(github());
  await waitFor(() => expect(updateReport()).toContain('never stayed up'));
  expect(update.news).toEqual([]);
  stop();
  localStorage.clear();
  const keep = start(github({ ...RELEASE, at: 200 }));
  await waitFor(() => expect(updateReport()).toContain('the newest'));
  expect(keep).not.toHaveBeenCalled();
});

it('Settings checks when asked: the newest, a newer one there to be had at once, or that it could not', async () => {
  const go = vi.fn();
  render(VersionRow, { go });
  const press = () => fireEvent.click(screen.getByRole('button'));
  const said = () => document.querySelector('.version [role=status]')!.textContent;
  let fetcher: ReturnType<typeof vi.fn> = vi.fn(async () => new Response('{}', { status: 403 }));
  const begin = (build: string, at: number) => (stop(), (stop = startUpdates({ build, at, firstMs: 1e6, fetcher: fetcher as unknown as typeof fetch, keep: async () => {} })));
  begin('bbbbbbb, 2026-12-30', 200);
  await press();
  await waitFor(() => expect(said()).toContain('Couldn’t check'));
  fetcher = github();
  begin(RELEASE.build, 300);
  await press();
  await waitFor(() => expect(said()).toBe('You have the newest version.'));
  begin('bbbbbbb, 2026-12-30', 200);
  await press();
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Update to 1.01'));
  expect(go).not.toHaveBeenCalled();
  await press();
  expect(go).toHaveBeenCalledTimes(1);
});
