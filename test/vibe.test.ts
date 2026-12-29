import { describe, expect, it } from 'vitest';
import { byVibe, known, pickVibe, vibeOf, type Known } from '../src/lib/vibe';
import { createFakeSpotify } from '../src/spotify/fake';
import type { ShelfRecord } from '../src/spotify/adapter';

const album = (id: string, by = 'Someone'): ShelfRecord => ({ uri: `spotify:album:${id}`, name: id, by, imageUrl: 'x' });
const list = (id: string): ShelfRecord => ({ uri: `spotify:playlist:${id}`, name: id, by: 'You', imageUrl: 'x' });
const now = { uri: 'spotify:track:t', artists: ['Weezer'], from: ['spotify:album:blue'] };
const nothing: Known = { moods: {}, artists: {}, playlists: {} };

describe('what goes with what is on', () => {
  it('its own mood first, another mood last, and never what is on', () => {
    const shelf = { albums: [album('blue', 'Weezer'), album('sad'), album('loud'), album('unknown')], playlists: [list('gym')] };
    const k = { ...nothing, moods: { [now.uri]: ['Intense', 'Festif'], 'spotify:album:sad': ['Chill'], 'spotify:album:loud': ['Intense'], 'spotify:playlist:gym': ['Festif'] } };
    expect(byVibe(shelf, now, k).map((r) => r.name)).toEqual(['loud', 'gym', 'unknown', 'sad']);
  });
  it('one by the same artist, not three, unless there is nothing else', () => {
    const own = ['a', 'b', 'c'].map((x) => album(x, 'Weezer'));
    const shelf = { albums: [...own, album('d'), album('e')], playlists: [] };
    expect(pickVibe(byVibe(shelf, now, nothing), now).filter((r) => r.by === 'Weezer')).toHaveLength(1);
    expect(pickVibe(byVibe({ albums: own, playlists: [] }, now, nothing), now)).toHaveLength(3);
  });
  it('the folder its artist is in counts', () => {
    const k = { ...nothing, artists: { weezer: 'Rock', pixies: 'Rock' }, playlists: { 'spotify:playlist:p': 'Rock' } };
    const shelf = { albums: [album('x'), album('y'), album('doolittle', 'Pixies')], playlists: [list('q'), list('p')] };
    expect(byVibe(shelf, now, k).slice(0, 2).map((r) => r.name).sort()).toEqual(['doolittle', 'p']);
  });
  it('asks for what it does not know, a few at a time, once', async () => {
    const shelf = { albums: Array.from({ length: 30 }, (_, i) => album(`n${i}`)), playlists: [] };
    const spotify = createFakeSpotify({ stored: { 'accueil:moods': '{"items":{"spotify:album:n1":["Chill"]}}' } });
    const asked: string[][] = [];
    spotify.moods = async (of) => (asked.push(of.map((o) => o.uri)), Object.fromEntries(of.map((o) => [o.uri, ['Chill']])));
    const k = known(spotify);
    expect(await vibeOf(spotify, shelf, now, k)).toHaveLength(3);
    expect(asked[0]).toHaveLength(6);
    expect(asked[0]![0]).toBe(now.uri);
    await vibeOf(spotify, shelf, now, k);
    expect(asked.flat().filter((u) => u === now.uri)).toHaveLength(1);
  });
  it('broken or missing findings do not matter', async () => {
    const spotify = createFakeSpotify({ stored: { 'accueil:moods': 'x', 'accueil:styles': 'null' } });
    spotify.moods = () => Promise.reject(new Error('no'));
    expect(await vibeOf(spotify, { albums: [album('a')], playlists: [] }, now, known(spotify))).toHaveLength(1);
  });
});
