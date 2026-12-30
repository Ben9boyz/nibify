// To Spotify a music video is a song of its own, on a record of its own with a still of the video for its cover. Switched to
// from the song it's of, it is that song still: the same record on the deck, the same cover, the same room. (It was another
// record: the turntable changed it, the room was painted from the still and all the text faded, while the video was starting.)
import { bare } from '../lib/lock';
import type { Track } from './adapter';

/** the still of a video, by what Spotify's picture names begin with (an album's cover: ab67616d) */
export const isStill = (url: string | null | undefined): boolean => /\/ab6742d3/.test(url ?? '');

const idOf = (uri: string) => uri.split(':').pop() || uri;

/** what's playing, with the record of the song it's the video of, when `song` (the last that was none) is that one */
export function filmed(playing: Track, song: Track | null): Track {
  if (!song || playing.uri === song.uri) return playing;
  const linked = !!song.videoLink?.includes(idOf(playing.uri));
  const named = !!playing.isVideo && bare(playing.name) === bare(song.name) && playing.artists[0]?.name === song.artists[0]?.name;
  if (!linked && !named) return playing;
  return { ...playing, isVideo: true, songUri: song.uri, name: song.name, artists: song.artists, album: song.album, coverUrl: song.coverUrl };
}
