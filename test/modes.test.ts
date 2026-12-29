// Shuffle and repeat as the player's buttons press them (lib/modes.ts), also where Spotify doesn't allow them.
import { modesReport, pressRepeat, pressShuffle, repeatNext } from '../src/lib/modes';
import { createFakeSpotify } from '../src/spotify/fake';

const said = () => document.querySelector('.nib-say')?.textContent ?? '';

describe('shuffle and repeat', () => {
  afterEach(() => document.querySelector('.nib-say')?.remove());

  it('turn on and off, and go round: off, all, one, off', async () => {
    const spotify = createFakeSpotify();
    let after = 0;
    await pressShuffle(spotify, () => after++);
    expect(spotify.nowPlaying().shuffle).toBe(true);
    await pressShuffle(spotify, () => after++);
    expect(spotify.nowPlaying().shuffle).toBe(false);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await pressRepeat(spotify, () => after++);
      seen.push(spotify.nowPlaying().repeat);
    }
    expect([seen, after, said()]).toEqual([['context', 'track', 'off'], 5, '']);
  });

  it('where Spotify allows neither, a press says so and asks nothing of it', async () => {
    const spotify = createFakeSpotify({ cant: { shuffle: true, repeatAll: true, repeatOne: true } });
    expect(repeatNext(spotify.nowPlaying())).toBeNull();
    await pressShuffle(spotify, () => {});
    expect(said()).toContain('shuffle');
    await pressRepeat(spotify, () => {});
    expect(said()).toContain('repeat');
    expect(spotify.nowPlaying().repeat).toBe('off');
    expect(modesReport(spotify.nowPlaying())).toMatch(/shuffle NO.*repeat: not allowed$/);
  });

  it('repeat goes past the one way that is not allowed', async () => {
    const spotify = createFakeSpotify({ cant: { repeatAll: true } });
    await pressRepeat(spotify, () => {});
    expect(spotify.nowPlaying().repeat).toBe('track');
    await pressRepeat(spotify, () => {});
    expect(spotify.nowPlaying().repeat).toBe('off');
  });
});
