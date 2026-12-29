// Undo beside what was just put in a playlist (src/lib/undo.ts), and what it may take out (spicetify.ts, takeBack).
import { say } from '../src/lib/say';
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { offer, offerUndo, startUndo, undoReport } from '../src/lib/undo';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { createSpicetifyAdapter } from '../src/spotify/spicetify';

const LIST = 'spotify:playlist:p';
const old = fakeTrack('Old', 'spotify:album:x');
const fake = () => createFakeSpotify({ playlists: [{ uri: LIST, name: 'Mood', songs: [old] }] });
const songs = async (s: ReturnType<typeof fake>) => (await s.playlist(LIST)).songs.map((t) => t.uri);
const NEW = 'spotify:track:new';
let stop = () => {};
beforeEach(() => void (document.body.innerHTML = ''));
afterEach(() => stop());

it('takes out what was added, by its button', async () => {
  const s = fake();
  const from = (await s.addToPlaylist(LIST, [NEW]))!;
  expect(from).toBe(1);
  offerUndo(s, { uri: LIST, uris: [NEW], from, text: 'Added 1 song to Mood' });
  expect(screen.getByRole('status').textContent).toBe('Added 1 song to MoodUndo');
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByText('Taken out again')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  expect(await songs(s)).toEqual([old.uri]);
});

it('⌘Z works with the volume touched last: a slider is not a box you type in', async () => {
  const s = fake();
  const back = vi.spyOn(s, 'takeBack');
  const slider = document.body.appendChild(Object.assign(document.createElement('input'), { type: 'range' }));
  offerUndo(s, { uri: LIST, uris: [NEW], from: 1, text: 'Added' });
  await fireEvent.keyDown(slider, { key: 'z', metaKey: true });
  expect(back).toHaveBeenCalled();
});

it('⌘Z does too while it shows, not in a box you type in, nor once it has gone', async () => {
  vi.useFakeTimers();
  const s = fake();
  const back = vi.spyOn(s, 'takeBack');
  const box = document.body.appendChild(document.createElement('input'));
  const offer = () => offerUndo(s, { uri: LIST, uris: [NEW], from: 1, text: 'Added' });
  offer();
  await fireEvent.keyDown(box, { key: 'z', metaKey: true });
  expect(back).not.toHaveBeenCalled();
  vi.advanceTimersByTime(8000);
  expect(screen.queryByRole('status')).toBeNull();
  await fireEvent.keyDown(document.body, { key: 'z', metaKey: true });
  expect(back).not.toHaveBeenCalled();
  offer();
  await fireEvent.keyDown(document.body, { key: 'z', metaKey: true });
  await fireEvent.keyDown(document.body, { key: 'z', metaKey: true });
  expect(back).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});

it('stays while the mouse is on it, one at a time, and says so when it could not', async () => {
  vi.useFakeTimers();
  const s = fake();
  offerUndo(s, { uri: LIST, uris: [NEW], from: 1, text: 'First' });
  offerUndo(s, { uri: LIST, uris: [NEW], from: 1, text: 'Second' });
  expect(screen.getAllByRole('status')).toHaveLength(1);
  await fireEvent.pointerEnter(screen.getByRole('status'));
  vi.advanceTimersByTime(20000);
  expect(screen.getByRole('status').textContent).toBe('SecondUndo');
  vi.useRealTimers();
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByText("Couldn't take it out again")).toBeTruthy();
  expect(undoReport()).toBe('songs: failed, not there');
  expect(await songs(s)).toEqual([old.uri]);
});

it('is out of the way while the next song is dragged, and there again after', async () => {
  offerUndo(fake(), { uri: LIST, uris: [NEW], from: 1, text: 'Added' });
  const box = screen.getByRole('status');
  await fireEvent.dragStart(document.body);
  expect(box.className).toBe('nib-undo is-aside');
  await fireEvent.dragEnd(document.body);
  expect(box.className).toBe('nib-undo');
});

it('pressed again it goes on back, one after another, the one before it offered meanwhile', async () => {
  vi.useFakeTimers();
  const back: string[] = [];
  const one = (n: string) => offer({ text: `${n} out`, undone: `${n} back`, back: async () => (await new Promise((r) => setTimeout(r, 50)), back.push(n)) });
  const z = () => fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  for (const n of ['a', 'b', 'c', 'd']) one(n);
  await z();
  await vi.advanceTimersByTimeAsync(60);
  expect(screen.getByRole('status').textContent).toContain('d back');
  await vi.advanceTimersByTimeAsync(1100);
  expect(screen.getByRole('status').textContent).toBe('c outUndo');
  // (twice at once: both, in their order)
  await z();
  await z();
  await vi.advanceTimersByTimeAsync(200);
  expect(back).toEqual(['d', 'c', 'b']);
  await vi.advanceTimersByTimeAsync(9000);
  expect(screen.queryByRole('status')).toBeNull();
  await z();
  expect(back).toHaveLength(3);
  vi.useRealTimers();
});

it('the 2D view is answered while nibify runs, and says it itself when not', () => {
  const ask = () => window.dispatchEvent(new CustomEvent('nibify:added', { cancelable: true, detail: { uri: LIST, uris: [NEW], from: 1, text: '1 track added', undo: 'Annuler' } }));
  expect(ask()).toBe(true);
  stop = startUndo(fake());
  expect(ask()).toBe(false);
  expect(screen.getByRole('button', { name: 'Annuler' })).toBeTruthy();
  stop();
  expect(screen.queryByRole('status')).toBeNull();
});

describe("in Spotify's own playlist", () => {
  const row = (uri: string, uid: string) => ({ uri, uid });
  const start = (rows: { uri: string; uid: string }[], { paged = true } = {}) => {
    const api = {
      getContents: vi.fn(async (_: string, { offset = 0, limit = 100 } = {}) => ({ items: paged ? rows.slice(offset, offset + limit) : rows.slice(0, limit), totalLength: rows.length })),
      add: vi.fn(async (_: string, uris: string[]) => void uris.forEach((u, i) => rows.push(row(u, `n${rows.length}${i}`)))),
      remove: vi.fn(async (_: string, gone: { uid: string }[]) => void gone.forEach((g) => rows.splice(rows.findIndex((r) => r.uid === g.uid), 1))),
    };
    (globalThis as any).Spicetify = { Platform: { PlaylistAPI: api } };
    return { api, rows, s: createSpicetifyAdapter() };
  };
  afterEach(() => void delete (globalThis as any).Spicetify);

  it('only the ones just added go, never the same song further up', async () => {
    const { api, rows, s } = start([row('spotify:track:a', '1'), row('spotify:track:b', '2')]);
    const from = await s.addToPlaylist(LIST, ['spotify:track:a', 'spotify:track:c']);
    expect(from).toBe(2);
    await s.takeBack(LIST, ['spotify:track:a', 'spotify:track:c'], from!);
    expect(rows).toEqual([row('spotify:track:a', '1'), row('spotify:track:b', '2')]);
    expect(api.remove).toHaveBeenCalledTimes(1);
  });

  it('nothing goes when they are not there any more, or when it cannot tell which they are', async () => {
    const one = start([row('spotify:track:a', '1')]);
    await expect(one.s.takeBack(LIST, ['spotify:track:a'], 1)).rejects.toThrow();
    // (a Spotify that reads from the top whatever is asked)
    const two = start([row('spotify:track:a', '1'), row('spotify:track:b', '2')], { paged: false });
    const from = await two.s.addToPlaylist(LIST, ['spotify:track:a']);
    await expect(two.s.takeBack(LIST, ['spotify:track:a'], from!)).rejects.toThrow();
    for (const { api } of [one, two]) expect(api.remove).not.toHaveBeenCalled();
  });

  it('is not offered where Spotify cannot take songs out, or does not say how many there were', async () => {
    const { api, s } = start([]);
    delete (api as any).remove;
    expect(await s.addToPlaylist(LIST, [NEW])).toBeNull();
    await waitFor(() => expect(api.add).toHaveBeenCalled());
  });
});

it('an error stands over the box, not on it; a new box takes the place of an older error', () => {
  document.body.innerHTML = '';
  say('Older');
  offer({ text: 'Done', back: () => {} });
  expect(document.querySelector('.nib-say')).toBeNull();
  say('Oh no');
  expect(document.querySelector('.nib-say')!.classList.contains('over')).toBe(true);
});

it("one that fails takes those before it along, not what was done meanwhile", async () => {
  document.body.innerHTML = '';
  const older = vi.fn();
  const newer = vi.fn();
  let fail = () => {};
  offer({ text: 'Older', back: older });
  offer({ text: 'Failing', back: () => new Promise((_, no) => (fail = () => no(new Error('no')))) });
  const press = () => document.querySelector<HTMLElement>('.nib-undo button')!.click();
  press();
  offer({ text: 'Newer', back: newer });
  fail();
  await new Promise((r) => setTimeout(r, 1200));
  expect(document.querySelector('.nib-undo span')!.textContent).toBe('Newer');
  press();
  await new Promise((r) => setTimeout(r, 0));
  press();
  expect(newer).toHaveBeenCalledTimes(1);
  expect(older).not.toHaveBeenCalled();
});

it('put aside for a drag that never said it was over, it shows again for the next one', () => {
  document.body.innerHTML = '';
  offer({ text: 'One', back: () => {} });
  const box = document.querySelector('.nib-undo')!;
  window.dispatchEvent(new Event('dragstart'));
  expect(box.classList.contains('is-aside')).toBe(true);
  offer({ text: 'Two', back: () => {} });
  expect(box.classList.contains('is-aside')).toBe(false);
});
