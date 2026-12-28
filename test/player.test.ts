// What's playing is read several times a second: the song in hand is kept while nothing about it changed.
import { createPlayer, same, settled } from '../src/lib/player.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

describe('the player, read again and again', () => {
  it('knows the same from the changed, however deep', () => {
    const song = () => ({ uri: 'a', n: 1, none: null, artists: [{ name: 'x' }, { name: 'y' }] });
    expect(same(song(), song())).toBe(true);
    expect(same(song(), { ...song(), artists: [{ name: 'x' }, { name: 'z' }] })).toBe(false);
    expect(same(song(), { ...song(), artists: [{ name: 'x' }] })).toBe(false);
    expect(same(song(), { ...song(), more: 1 })).toBe(false);
    expect(same(song(), null)).toBe(false);
    expect(same([], {})).toBe(false);
    expect(same(null, null)).toBe(true);
  });

  it('keeps the song it has, and all of it while nothing moved', () => {
    const spotify = createFakeSpotify();
    spotify.play([fakeTrack('one'), fakeTrack('two')], null);
    const player = createPlayer(spotify);
    const was = player.now;
    expect(settled(was, structuredClone(was))).toBe(was);
    const moved = settled(was, { ...structuredClone(was), paused: !was.paused });
    expect(moved).not.toBe(was);
    expect(moved.track).toBe(was.track);
    player.stop();
  });
});
