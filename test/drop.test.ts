// What a drag carries, read for nibify's library (the owner's ask): songs and albums, from Spotify's pages and nibify's own.
import { canTake, dropped } from '../src/lib/drop';

const dt = (data: Record<string, string>) => ({ types: Object.keys(data), getData: (t: string) => data[t] ?? '' });

describe('what a drag carries', () => {
  it("reads Spotify's own songs (text/x-spotify-tracks), several at once, once each", () => {
    expect(dropped(dt({ 'text/x-spotify-tracks': 'spotify:track:a,spotify:track:b\nspotify:track:a' }))).toEqual({ songs: ['spotify:track:a', 'spotify:track:b'], albums: [] });
  });

  it('falls back to links (text/uri-list), songs and albums alike', () => {
    expect(dropped(dt({ 'text/uri-list': 'https://open.spotify.com/track/x1\r\nhttps://open.spotify.com/album/al9?si=zz' }))).toEqual({ songs: ['spotify:track:x1'], albums: ['spotify:album:al9'] });
  });

  it("reads an album's address, and nibify's own queue's song (text/plain)", () => {
    expect(dropped(dt({ 'text/x-spotify-tracks': 'spotify:album:al1' })).albums).toEqual(['spotify:album:al1']);
    expect(dropped(dt({ 'text/plain': 'spotify:track:q1' })).songs).toEqual(['spotify:track:q1']);
  });

  it('takes episodes too, and nothing else (artists, playlists, plain words)', () => {
    expect(dropped(dt({ 'text/plain': 'spotify:episode:e1 spotify:artist:r spotify:playlist:p hello' }))).toEqual({ songs: ['spotify:episode:e1'], albums: [] });
  });

  it('says during the drag whether it may be songs (only the kinds are known then)', () => {
    expect(canTake(['text/x-spotify-tracks'])).toBe(true);
    expect(canTake(['text/uri-list'])).toBe(true);
    expect(canTake(['text/plain'])).toBe(true);
    expect(canTake(['Files'])).toBe(false);
  });
});
