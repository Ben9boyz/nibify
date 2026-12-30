// To Spotify a music video is a song of its own, on a record of its own with a still of the video for its cover. Switched to
// from the song it's of, it is that song still: the same record on the deck, the same cover, the same room. (It was another
// record: the turntable changed it, the room was painted from the still and all the text faded, while the video was starting.)
import { bare } from '../lib/lock';
import type { Track } from './adapter';

/** the still of a video, by what Spotify's picture names begin with (an album's cover: ab67616d) */
export const isStill = (url: string | null | undefined): boolean => /\/ab6742d3/.test(url ?? '');

const idOf = (uri: string) => uri.split(':').pop() || uri;

/** What's playing, with the record of the song it's the video of, when that is among `songs`: the last that played and was no
 *  video, and those next to it in the queue (from one video to the next, its song never played). */
export function filmed(playing: Track, ...songs: (Track | null)[]): Track {
  for (const song of songs) {
    const as = filmOf(playing, song);
    if (as) return as;
  }
  return playing;
}
function filmOf(playing: Track, song: Track | null): Track | null {
  if (!song || song.isVideo || playing.uri === song.uri) return null;
  const linked = !!song.videoLink?.includes(idOf(playing.uri));
  const named = !!playing.isVideo && bare(playing.name) === bare(song.name) && playing.artists[0]?.name === song.artists[0]?.name;
  if (!linked && !named) return null;
  return { ...playing, isVideo: true, songUri: song.uri, name: song.name, artists: song.artists, album: song.album, coverUrl: song.coverUrl };
}
