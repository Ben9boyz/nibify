// The real adapter against a stand-in `Spicetify` global, shaped like Spotify's.
import { createSpicetifyAdapter, spicetifyReady } from '../src/spotify/spicetify';

function stubSpicetify() {
  const calls: unknown[][] = [];
  const record = (name: string) => (...args: unknown[]) => void calls.push([name, ...args]);
  const listeners: Array<(loc: unknown) => void> = [];
  const Spicetify = {
    Player: {
      data: {
        item: {
          uri: 'spotify:track:1',
          name: 'Song',
          artists: [{ name: 'Band', uri: 'spotify:artist:b' }],
          album: { name: 'Record', uri: 'spotify:album:r' },
          duration: { milliseconds: 200_000 },
          metadata: { image_xlarge_url: 'spotify:image:ab67616d0000b273' },
        },
        context: { uri: 'spotify:album:r' },
      },
      isPlaying: () => {
        throw new Error('no state yet');
      },
      getProgress: () => 1234,
      getShuffle: () => true,
      getRepeat: () => 2,
      getVolume: () => 0.7,
      getMute: () => false,
      addEventListener: record('addEventListener'),
      removeEventListener: record('removeEventListener'),
      setRepeat: record('setRepeat'),
      setVolume: record('setVolume'),
      back: record('back'),
    },
    Platform: {
      History: {
        location: { pathname: '/search' },
        replace: record('replace'),
        listen(cb: (loc: unknown) => void) {
          listeners.push(cb);
          return () => {};
        },
      },
    },
  };
  (globalThis as Record<string, unknown>).Spicetify = Spicetify;
  return { calls, visit: (loc: unknown) => listeners.forEach((l) => l(loc)) };
}

describe('the Spicetify adapter', () => {
  afterEach(() => delete (globalThis as Record<string, unknown>).Spicetify);

  it('waits until Spicetify has a player and a history', () => {
    expect(spicetifyReady()).toBe(false);
    stubSpicetify();
    expect(spicetifyReady()).toBe(true);
  });

  it('reads now playing, even before the player can say whether it plays', () => {
    stubSpicetify();
    expect(createSpicetifyAdapter().nowPlaying()).toEqual({
      track: {
        uri: 'spotify:track:1',
        name: 'Song',
        artists: [{ name: 'Band', uri: 'spotify:artist:b' }],
        album: { name: 'Record', uri: 'spotify:album:r' },
        durationMs: 200_000,
        coverUrl: 'https://i.scdn.co/image/ab67616d0000b273',
      },
      contextUri: 'spotify:album:r',
      positionMs: 1234,
      paused: true,
      shuffle: true,
      repeat: 'track',
      volume: 0.7,
      muted: false,
    });
  });

  it('turns controls into Spicetify calls', () => {
    const { calls } = stubSpicetify();
    const spotify = createSpicetifyAdapter();
    spotify.previous();
    spotify.setRepeat('context');
    spotify.setVolume(3);
    spotify.replace('/accueil');
    expect(calls).toEqual([['back'], ['setRepeat', 1], ['setVolume', 1], ['replace', '/accueil']]);
  });

  it('reports page changes, whichever shape History.listen hands over', () => {
    const { visit } = stubSpicetify();
    const seen: string[] = [];
    createSpicetifyAdapter().onNavigate((p) => seen.push(p));
    visit({ pathname: '/' });
    visit({ location: { pathname: '/home' } });
    expect(seen).toEqual(['/', '/home']);
  });
});
