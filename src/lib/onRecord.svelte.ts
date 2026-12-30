// Where the playing song sits on its record: its album, asked of Spotify when the album changes, gives the disc, the
// song's place on it, the needle's place and which record is on the platter. Shared by the full-screen player and
// the turntable in Spotify's Now Playing panel. Call it while a part is being set up (it keeps an effect).
import { patiently } from './patient';
import { byDisc, needleAt, whereOnRecord, type PlaceOnRecord } from './byDisc';
import type { Album, NowPlaying, SpotifyAdapter, Track } from '../spotify/adapter';
import { untrack } from 'svelte';

export interface OnRecord {
  /** the whole record, once Spotify has given it */
  readonly album: Album | null;
  readonly place: PlaceOnRecord<Album['songs'][number]> | null;
  /** how far the needle has crossed the record, 0–1, or null when not known */
  readonly needle: number | null;
  /** one per album and disc: another one drops onto the platter */
  readonly onDeck: string;
  /** where its songs change, as `needle` counts (each to a thousandth, so the same ones are the same words); '' not known */
  readonly gaps: string;
  /** a single, by how many songs it has (false until Spotify has said) */
  readonly single: boolean;
  /** Spotify has said what record it is, or can't: how large it is and which disc is known */
  readonly known: boolean;
}

/** a record with no more songs than this is a single: its song, another side and a mix */
const SINGLE_SONGS = 3;
export const isSingle = (songs: number): boolean => songs > 0 && songs <= SINGLE_SONGS;

export function onRecord(spotify: SpotifyAdapter, now: () => NowPlaying): OnRecord {
  const track = $derived<Track | null>(now().track);
  // (asked again only when the album changes: Spotify is read every tick, a new song object each time, and an effect
  // on the object would drop the answer still on its way)
  const albumUri = $derived(track?.album.uri ?? null);
  let album = $state.raw<Album | null>(null);
  let missed = $state<string | null>(null);
  $effect(() => {
    const uri = albumUri;
    if (!uri || untrack(() => album?.uri) === uri) return;
    // (missed once, it's asked for again: the needle had no place for the rest of the album)
    return patiently(() => spotify.album(uri), { got: (a) => (album = a), failed: () => ((album = null), (missed = uri)) }).stop;
  });
  const discs = $derived(album && album.uri === track?.album.uri ? byDisc(album.songs) : null);
  const place = $derived(track && discs ? whereOnRecord(discs, track.songUri ?? track.uri, now().positionMs) : null);
  const needle = $derived(place ? needleAt(place) : null);
  const gaps = $derived.by(() => {
    let sum = 0;
    return (place?.segments ?? []).slice(0, -1).map((s) => (sum += s.share).toFixed(3)).join();
  });
  const single = $derived(!!album && album.uri === track?.album.uri && isSingle(album.songs.length));
  const onDeck = $derived(track ? `${track.album.uri} ${place?.disc.number ?? 1}` : '');
  return {
    get album() {
      return album && album.uri === track?.album.uri ? album : null;
    },
    get place() {
      return place;
    },
    get needle() {
      return needle;
    },
    get onDeck() {
      return onDeck;
    },
    get gaps() {
      return gaps;
    },
    get single() {
      return single;
    },
    get known() {
      return !albumUri || album?.uri === albumUri || missed === albumUri;
    },
  };
}
