// Play on an album or playlist, wherever it's pressed (its cover in the 2D view, its pin, the library, its drop-down and
// sleeve): from its start, or from any song when it's shuffled. Which it is is Spotify's to say, and it does so only as the
// record begins: it's begun by what's known of it (shuffleMemory.svelte.ts), and put right if Spotify has it otherwise.
// Asked for by its address alone, Spotify goes on from the song it stopped at; that has a button of its own (leftOff.ts).
import type { SpotifyAdapter } from '../spotify/adapter';
import { byDisc } from './byDisc';
import { wantsShuffle } from './lock.svelte';
import { tryTo } from './say';
import { askedFor, wayNow, wayOf, type Way } from './shuffleMemory.svelte';

export const isRecord = (uri: string | null | undefined): uri is string => !!uri && /^spotify:(album|playlist):/.test(uri);

const LOOK_MS = 100;
/** Spotify has put Shuffle as it has it for a record this long after that has begun */
const SETTLED_MS = 1200;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** the last record begun here: an older one is no longer looked after */
let turn = 0;

/** once it plays; false: it never came (a lock refused it), or something else was begun */
async function plays(spotify: SpotifyAdapter, uri: string, mine: number): Promise<boolean> {
  for (let i = 0; i < 80 && mine === turn; i++) {
    if (spotify.nowPlaying().contextUri === uri) return true;
    await wait(LOOK_MS);
  }
  return false;
}

/** Shuffle as it was asked for, for a record just begun: only once it plays, or it would be the last one's that is changed */
export async function setWay(spotify: SpotifyAdapter, uri: string, way: Way): Promise<void> {
  const mine = turn;
  if (!(await plays(spotify, uri, mine))) return;
  // (Spotify puts it as it had it a moment after: put right again then)
  for (let ms = 0; ms <= SETTLED_MS; ms += LOOK_MS * 3) {
    const now = spotify.nowPlaying();
    if (mine !== turn || now.contextUri !== uri || now.mixed) return;
    if (way !== 'smart' && now.shuffle !== (way === 'on')) await spotify.setShuffle(way === 'on').catch(() => {});
    await wait(LOOK_MS * 3);
  }
  if (way === 'smart' && mine === turn && spotify.nowPlaying().contextUri === uri) await spotify.smartShuffle().catch(() => {});
}

export async function playRecord(spotify: SpotifyAdapter, uri: string, then?: () => void): Promise<void> {
  const list = uri.startsWith('spotify:playlist:');
  const begin = async () => {
    const mine = ++turn;
    const now = spotify.nowPlaying();
    const way = now.contextUri === uri ? (now.mixed ? 'on' : wayNow(now)) : wayOf(uri);
    const asked = askedFor(uri);
    if (way !== 'off') {
      wantsShuffle(uri);
      await spotify.playShuffled(uri, { asSpotify: !asked });
      if (asked) void setWay(spotify, uri, asked);
      return;
    }
    // (can't be read: Spotify may still play it)
    const songs = await (list ? spotify.playlist(uri) : spotify.album(uri)).then((a) => a.songs).catch(() => []);
    const first = (list ? songs[0] : byDisc(songs)[0]?.tracks[0])?.uri;
    if (mine !== turn) return;
    const was = spotify.nowPlaying().shuffle;
    await spotify.playAlbum(uri, first);
    if (asked) void setWay(spotify, uri, asked);
    else if (songs.length > 1) void shuffledAfterAll(spotify, uri, first, was, mine);
  };
  await tryTo(`play this ${list ? 'playlist' : 'album'}`, begin(), then);
}

/** Begun at its first song, and Spotify has it shuffled: any song of it instead, as Spotify would have begun it */
async function shuffledAfterAll(spotify: SpotifyAdapter, uri: string, first: string | undefined, was: boolean, mine: number): Promise<void> {
  if (!(await plays(spotify, uri, mine))) return;
  for (let ms = 0; ms <= SETTLED_MS; ms += LOOK_MS) {
    const now = spotify.nowPlaying();
    // (another song by now: skipped, or pressed)
    if (mine !== turn || now.contextUri !== uri || (ms > 0 && now.track?.uri !== first)) return;
    // (on before it began too: that's the last record's, till Spotify has had time to turn it off)
    if (now.shuffle && (!was || ms >= SETTLED_MS)) return void spotify.playShuffled(uri, { asSpotify: true }).catch(() => {});
    await wait(LOOK_MS);
  }
}

/** One song of a record: that one now, and the others after it as Spotify has the record, or as was asked for here. */
export async function playSong(spotify: SpotifyAdapter, uri: string, song: string, ...copy: number[]): Promise<void> {
  turn++;
  const asked = askedFor(uri);
  await spotify.playAlbum(uri, song, ...copy);
  if (asked) void setWay(spotify, uri, asked);
}

/** … and in the record's own order from there, however it's played else (Continue, the start question) */
export async function playInOrder(spotify: SpotifyAdapter, uri: string, song?: string): Promise<void> {
  turn++;
  await spotify.playAlbum(uri, song);
  void setWay(spotify, uri, 'off');
}
