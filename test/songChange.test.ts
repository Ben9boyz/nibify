// The moment the song changes, on a computer or a line that is slow: what is on screen stays until the new is there.
import { render } from '@testing-library/svelte';
import { tick } from 'svelte';
import * as covers from '../src/lib/coverColours';
import { songTimes, startSongTimes } from '../src/lib/songTimes';
import Vinyl from '../src/parts/Vinyl.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('style');
});

it("a record keeps its colours until the next cover's are read, and loses them when they can't be", async () => {
  const give: Record<string, (l: any) => void> = {};
  vi.spyOn(covers, 'coverDyes').mockImplementation((url) => new Promise((done) => (give[url] = done)));
  const { rerender } = render(Vinyl, { image: 'cover:a', press: 'glass' });
  const colour = () => document.querySelector<HTMLElement>('.vinyl')!.style.getPropertyValue('--v1');
  const blank = colour();
  give['cover:a']!({ palette: ['#111111', '#aa0000', '#222222'], tone: null });
  await vi.waitFor(() => expect(colour()).toBe('#aa0000'));
  await rerender({ image: 'cover:b' });
  await tick();
  expect(colour()).toBe('#aa0000');
  give['cover:b']!({ palette: ['#111111', '#0000aa', '#222222'], tone: null });
  await vi.waitFor(() => expect(colour()).toBe('#0000aa'));
  // (no song at all: the plain one)
  await rerender({ image: null });
  await tick();
  expect(colour()).toBe(blank);
});

it('the report says how long after the change the words, the record and the background followed, and names no song', async () => {
  document.body.innerHTML = '<div class="main-nowPlayingWidget-trackInfo">One</div>';
  const spotify = createFakeSpotify();
  const songs = ['a', 'b'].map((c) => ({ ...fakeTrack(`Song ${c}`), coverUrl: `cover:${c}` }));
  spotify.play(songs, null, 0);
  const frames: (() => void)[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => frames.push(() => f(0)));
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const stop = startSongTimes(spotify);
  expect(songTimes()).toBe('(none yet)');
  spotify.next();
  now += 300;
  document.querySelector('.main-nowPlayingWidget-trackInfo')!.textContent = 'Two';
  frames.shift()!();
  now += 5000;
  frames.shift()!();
  expect(songTimes()).toBe('text 300, record not seen to change, background not seen to change, stood still 5000 ms');
  expect(frames).toHaveLength(0);
  stop();
});
