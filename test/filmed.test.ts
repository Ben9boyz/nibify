// A music video is a song of its own to Spotify: here it stays on the record of the song it's of (src/spotify/filmed.ts).
import { fakeTrack } from '../src/spotify/fake';
import { filmed, isStill } from '../src/spotify/filmed';

const song = { ...fakeTrack('Talk', 'spotify:album:beatopia'), coverUrl: 'https://i.scdn.co/image/ab67616d0000b273aa' };
const video = { ...fakeTrack('Talk (Official Video)', 'spotify:album:talk'), uri: 'spotify:track:v1', coverUrl: 'https://i.scdn.co/image/ab6742d3000053b7aa', isVideo: true };

describe('a music video', () => {
  it('has the record, the cover and the name of the song it was switched to from', () => {
    expect(filmed(video, song)).toMatchObject({ uri: 'spotify:track:v1', songUri: song.uri, name: 'Talk', album: song.album, coverUrl: song.coverUrl, isVideo: true });
  });
  it('is known by Spotify’s own link too, whatever it’s called', () => {
    expect(filmed({ ...video, name: 'Beabadoobee live', isVideo: undefined }, { ...song, videoLink: 'v1 ' }).album).toEqual(song.album);
  });
  it('of another song, or with none before it, is as Spotify has it', () => {
    expect(filmed(video, null)).toBe(video);
    expect(filmed(video, { ...song, name: 'Care' })).toBe(video);
    const theirs = { ...video, artists: [{ name: 'Another', uri: '' }] };
    expect(filmed(theirs, song)).toBe(theirs);
  });
  it('the next song, of the same name but no video, is a song', () => {
    const live = { ...video, isVideo: undefined };
    expect(filmed(live, song)).toBe(live);
  });
  it('is told by its cover, a still of it', () => {
    expect(isStill(video.coverUrl)).toBe(true);
    expect(isStill(song.coverUrl)).toBe(false);
    expect(isStill(null)).toBe(false);
  });
});
