// Dropped on the player: into the queue (src/lib/queueDrop.ts).
import { fireEvent, screen, waitFor } from '@testing-library/svelte';
import { startQueueDrop } from '../src/lib/queueDrop';
import { startUndo, undoReport } from '../src/lib/undo';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const song = (n: string, disc = 1, k = 1) => ({ ...fakeTrack(n, 'spotify:album:two'), uri: `spotify:track:${n}`, disc, n: k });
const album = { uri: 'spotify:album:two', name: 'Two', artists: [], coverUrl: null, songs: [song('b1', 2, 1), song('a2', 1, 2), song('a1', 1, 1)] };
const drag = (held: Record<string, string>) => ({ types: Object.keys(held), getData: (t: string) => held[t] ?? '', dropEffect: 'none' });
let stops: (() => void)[] = [];
function begin() {
  document.body.innerHTML = '<div class="Root__now-playing-bar"><button id="in">x</button></div><p id="out">y</p>';
  const bar = document.querySelector<HTMLElement>('.Root__now-playing-bar')!;
  for (const k of ['offsetWidth', 'offsetHeight']) Object.defineProperty(bar, k, { value: 90 });
  const spotify = createFakeSpotify({ albums: [album], playlists: [{ uri: 'spotify:playlist:p', name: 'P', songs: [song('x'), song('y')] }] });
  stops = [startQueueDrop(spotify), startUndo(spotify)];
  return { spotify, inside: document.getElementById('in')!, outside: document.getElementById('out')!, names: () => spotify.queue().queued.map((q) => q.track.uri.split(':')[2]) };
}
afterEach(() => stops.forEach((s) => s()));
const place = () => document.querySelector('.nib-to-queue');

it('songs go in, and out again by Undo; what was queued stays', async () => {
  const { spotify, inside, names } = begin();
  await spotify.addToQueue(['spotify:track:one']);
  const dt = drag({ 'text/x-spotify-tracks': 'spotify:track:one\nspotify:track:three' });
  await fireEvent.dragOver(inside, { dataTransfer: dt });
  expect(place()?.classList.contains('is-over')).toBe(true);
  await fireEvent.drop(inside, { dataTransfer: dt });
  expect(place()).toBeNull();
  await waitFor(() => expect(names()).toEqual(['one', 'one', 'three']));
  expect(await screen.findByText('2 songs added to the queue')).toBeTruthy();
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(names()).toEqual(['one']));
});

it('undone, only as many are taken out as went in, the last ones', async () => {
  const { spotify, inside, names } = begin();
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/x-spotify-tracks': 'spotify:track:one' }) });
  await screen.findByText('Added to the queue');
  await spotify.addToQueue(['spotify:track:two', 'spotify:track:one']);
  await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(names()).toEqual(['one', 'two']));
  await new Promise((r) => setTimeout(r, 160));
  expect(names()).toEqual(['one', 'two']);
});

it('an album goes in disc by disc, a playlist as it is', async () => {
  const { inside, names } = begin();
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/uri-list': 'https://open.spotify.com/album/two' }) });
  await waitFor(() => expect(names()).toEqual(['a1', 'a2', 'b1']));
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/uri-list': 'https://open.spotify.com/playlist/p' }) });
  await waitFor(() => expect(names()).toEqual(['a1', 'a2', 'b1', 'x', 'y']));
});

it("anywhere else it's left alone, and so is a row of the queue being moved", async () => {
  const { inside, outside, names } = begin();
  const dt = drag({ 'text/x-spotify-tracks': 'spotify:track:three' });
  expect(await fireEvent.dragOver(outside, { dataTransfer: dt })).toBe(true);
  expect(place()?.classList.contains('is-over')).toBe(false);
  expect(await fireEvent.drop(outside, { dataTransfer: dt })).toBe(true);
  for (const held of <Record<string, string>[]>[{ 'text/plain': 'spotify:track:three' }]) {
    expect(await fireEvent.dragOver(inside, { dataTransfer: drag(held) })).toBe(true);
    expect(place()).toBeNull();
  }
  expect(names()).toEqual([]);
});

it('a pin of the 2D view goes in too; an artist there does not, and it says so', async () => {
  const { inside, names } = begin();
  const pin = (uri: string) => ({ dataTransfer: drag({ 'application/x-accueil-pin': uri }) });
  await fireEvent.drop(inside, pin('spotify:playlist:p'));
  await waitFor(() => expect(names()).toEqual(['x', 'y']));
  await fireEvent.drop(inside, pin('spotify:artist:z'));
  expect(await screen.findByText('Songs, albums and playlists can go in the queue')).toBeTruthy();
  expect(names()).toEqual(['x', 'y']);
});

it('of Liked Songs the newest hundred go in, newest first', async () => {
  const { spotify, inside, names } = begin();
  for (let i = 0; i < 130; i++) await spotify.setLiked(`spotify:track:n${i}`, true);
  await fireEvent.drop(inside, { dataTransfer: drag({ 'application/x-accueil-pin': 'accueil:liked' }) });
  expect(await screen.findByText('Your 100 newest liked songs added to the queue')).toBeTruthy();
  expect([names()[0], names()[99], names().length]).toEqual(['n129', 'n30', 100]);
});

it('says so when Spotify refuses, with nothing to undo', async () => {
  const { spotify, inside } = begin();
  vi.spyOn(spotify, 'addToQueue').mockRejectedValue(new Error('no'));
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/x-spotify-tracks': 'spotify:track:three' }) });
  expect(await screen.findByText("Couldn't add that to the queue")).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it("an artist can't go in, and it says what can; a picture from elsewhere is left without a word", async () => {
  const { inside, names } = begin();
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/uri-list': 'https://example.com/cat.png' }) });
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByRole('status')).toBeNull();
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/uri-list': 'https://open.spotify.com/artist/z' }) });
  expect(await screen.findByText('Songs, albums and playlists can go in the queue')).toBeTruthy();
  expect(names()).toEqual([]);
});

it("the player's own song, let go on it by a slip, isn't queued; the next drag is", async () => {
  const { inside, outside, names } = begin();
  const dt = drag({ 'text/uri-list': 'https://open.spotify.com/track/three' });
  await fireEvent.dragStart(inside, { dataTransfer: dt });
  expect(await fireEvent.dragOver(inside, { dataTransfer: dt })).toBe(true);
  expect(place()).toBeNull();
  await fireEvent.drop(inside, { dataTransfer: dt });
  await fireEvent.dragEnd(inside);
  await fireEvent.dragStart(outside, { dataTransfer: dt });
  await fireEvent.drop(inside, { dataTransfer: dt });
  await waitFor(() => expect(names()).toEqual(['three']));
});

it("a playlist slow to read is said to be on its way", async () => {
  const { spotify, inside, names } = begin();
  const read = spotify.playlist.bind(spotify);
  vi.spyOn(spotify, 'playlist').mockImplementation(async (u) => (await new Promise((r) => setTimeout(r, 500)), read(u)));
  await fireEvent.drop(inside, { dataTransfer: drag({ 'text/uri-list': 'https://open.spotify.com/playlist/p' }) });
  expect(await screen.findByText('Adding to the queue…')).toBeTruthy();
  expect(await screen.findByText('2 songs added to the queue')).toBeTruthy();
  expect(names()).toEqual(['x', 'y']);
});

describe('with songs queued already', () => {
  const across = (el: Element, x: number, held: Record<string, string>) => {
    const at = (type: string) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 40 });
      Object.defineProperty(e, 'dataTransfer', { value: drag(held) });
      return e;
    };
    el.dispatchEvent(at('dragover'));
    place()!.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 80 }) as DOMRect;
    el.dispatchEvent(at('dragover'));
    const next = place()!.classList.contains('is-next');
    el.dispatchEvent(at('drop'));
    return next;
  };

  it('the left half plays next, in order; the right half queues after them; Undo leaves what was there', async () => {
    const { spotify, inside, names } = begin();
    await spotify.addToQueue(['spotify:track:one', 'spotify:track:two']);
    expect(across(inside, 100, { 'text/x-spotify-tracks': 'spotify:track:p\nspotify:track:q' })).toBe(true);
    expect(await screen.findByText('2 songs play next')).toBeTruthy();
    expect(names()).toEqual(['p', 'q', 'one', 'two']);
    await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(names()).toEqual(['one', 'two']));
    expect(across(inside, 900, { 'text/x-spotify-tracks': 'spotify:track:p' })).toBe(false);
    await waitFor(() => expect(names()).toEqual(['one', 'two', 'p']));
  });

  it("couldn't be put first: said to be at the end", async () => {
    const { spotify, inside } = begin();
    await spotify.addToQueue(['spotify:track:one']);
    vi.spyOn(spotify, 'moveInQueue').mockRejectedValue(new Error('no'));
    across(inside, 100, { 'text/x-spotify-tracks': 'spotify:track:p' });
    expect(await screen.findByText('Added to the queue, at the end')).toBeTruthy();
    expect(undoReport()).toBe("queued 1, couldn't be put first (1 there): offered");
  });
});

it("an artist picked up isn't offered the player at all; the next drag is", async () => {
  const { inside, outside } = begin();
  const pick = async (held: Record<string, string>) => {
    const dt = { dataTransfer: drag(held) };
    await fireEvent.dragStart(outside, dt);
    const taken = !(await fireEvent.dragOver(inside, dt));
    const lit = !!place();
    await fireEvent.dragEnd(outside);
    return [taken, lit];
  };
  expect(await pick({ 'text/uri-list': 'https://open.spotify.com/artist/z' })).toEqual([false, false]);
  expect(await pick({ 'application/x-accueil-pin': 'spotify:artist:z' })).toEqual([false, false]);
  expect(await pick({ 'text/uri-list': 'https://open.spotify.com/album/two' })).toEqual([true, true]);
  expect(await pick({ 'application/x-accueil-pin': 'accueil:liked' })).toEqual([true, true]);
});
