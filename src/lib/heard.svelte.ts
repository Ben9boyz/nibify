// The songs heard since what plays (an album, a playlist) came on: shuffled, or out of a playlist, the songs before the
// playing one on its record needn't have been. For full screen's bar of the record. Skipped past, a song wasn't heard.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

/** on for this long, it was heard */
export const HEARD_MS = 10_000;

let all = $state.raw<{ from: string | null; songs: ReadonlySet<string> }>({ from: null, songs: new Set() });

/** Has this song been heard since what plays now came on? */
export const wasHeard = (contextUri: string | null, uri: string): boolean => all.from === contextUri && all.songs.has(uri);

export function startHeard(spotify: SpotifyAdapter): Unsubscribe {
  let on: { uri: string; since: number } | null = null;
  const look = () => {
    const { track, contextUri } = spotify.nowPlaying();
    const uri = track?.songUri ?? track?.uri ?? null;
    if (on?.uri === uri && all.from === contextUri) return;
    const kept = all.from === contextUri ? all.songs : new Set<string>();
    if (all.from !== contextUri) all = { from: contextUri, songs: kept };
    else if (on && Date.now() - on.since >= HEARD_MS && !kept.has(on.uri)) all = { from: contextUri, songs: new Set([...kept, on.uri]) };
    on = uri ? { uri, since: Date.now() } : null;
  };
  look();
  return spotify.onSongChange(look);
}
