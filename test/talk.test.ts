// Between songs, when the DJ talks (src/lib/talk.ts): the room stays, and full screen shows nothing it doesn't know.
import { flushSync } from 'svelte';
import { render, screen, waitFor } from '@testing-library/svelte';
import Words from '../src/parts/Words.svelte';
import { startRoom } from '../src/lib/room.svelte';
import { isDj, isTalk } from '../src/lib/talk';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const talk = { ...fakeTrack('Up next'), uri: 'spotify:media:xyz', artists: [{ name: 'DJ X', uri: '' }], album: { name: '', uri: '' }, durationMs: 0, coverUrl: 'dj' };

it('tells the DJ from a song', () => {
  expect([isTalk(talk), isDj(talk)]).toEqual([true, true]);
  for (const uri of ['spotify:track:a', 'spotify:local:a', 'spotify:episode:a']) expect(isTalk({ ...talk, uri })).toBe(false);
  expect(isTalk(null)).toBe(false);
  expect(isDj({ uri: 'spotify:ad:a', artists: [{ name: 'Djungle' }] })).toBe(false);
});

it('the words say so, and are never asked for', async () => {
  const spotify = createFakeSpotify();
  const asked = vi.spyOn(spotify, 'lyrics');
  render(Words, { spotify, track: talk, positionMs: 0, onseek: () => {} });
  expect(await screen.findByText('The DJ has the word.')).toBeTruthy();
  expect(asked).not.toHaveBeenCalled();
});

it('the room keeps the last song’s colours while the DJ talks, though the picture can’t be read', async () => {
  const spotify = createFakeSpotify();
  const song = { ...fakeTrack('One'), coverUrl: 'one' };
  spotify.play([song, talk], null);
  const colours = vi.fn(async (url: string) => (url === 'one' ? { tone: { main: '#804030', accent: '#c04020', light: 0.4 }, palette: null, blur: 'data:image/webp;base64,AAAA', shows: ['#ffffff', '#c0a080'] as [string, string] } : null));
  const stop = startRoom(spotify, { colours, hour: () => 13 });
  const paint = () => document.documentElement.getAttribute('style') ?? '';
  await waitFor(() => expect(paint()).toContain('AAAA'));
  const before = paint();
  spotify.next();
  flushSync();
  await waitFor(() => expect(colours).toHaveBeenCalledWith('dj'));
  await new Promise((r) => setTimeout(r, 50));
  expect(paint()).toBe(before);
  stop();
});
