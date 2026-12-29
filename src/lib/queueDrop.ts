// Songs, an album or a playlist dropped on the player go into the queue: on Spotify's bar at the bottom, or on nibify's
// sidebar. While something that can go there is dragged the player has a line round it; held over it, it says what
// letting go does; with songs queued already it has two halves, before them and after. Said with Undo beside it afterwards (undo.ts).
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { DRAG_TYPES, dropped } from './drop';
import { queueUp } from './queueUp';
import { offer } from './undo';

const PLAYER = '.Root__now-playing-bar, footer[data-testid="now-playing-bar"], #nibify-sidebar';
/** (not text/plain alone: that's a row of nibify's own queue being moved, or any words at all) */
/** a pin of the 2D view, on its way along the others or down here: its address, alone */
const PIN_DRAG = 'application/x-accueil-pin';
const TELLING = [...DRAG_TYPES.filter((t) => t !== 'text/plain'), PIN_DRAG];
/** Liked Songs, as the 2D view's pin and as Spotify's own row carry it; thousands of songs, often: the newest go in */
const LIKED = /accueil:liked|collection[:/]tracks/;
const LIKED_MOST = 100;
const SPOTIFYS = /spotify:|accueil:|open\.spotify\.com/;
const FITS = /(track|episode|album|playlist)[/:]|accueil:liked|collection[:/]tracks/;
const saidIn = (dt: DataTransfer | null) => [PIN_DRAG, ...DRAG_TYPES].map((t) => dt?.getData(t) ?? '').join(' ');
/** no word of the drag for so long: it's over (what's dragged may be gone, and then nothing says so) */
const QUIET_MS = 900;
/** said to be on its way when it takes longer than this */
const SLOW_MS = 350;

/** The songs in what was dropped, in order: an album's disc by disc, a playlist's as it is. */
async function songsIn(spotify: SpotifyAdapter, held: DataTransfer): Promise<string[]> {
  const pin = held.getData(PIN_DRAG);
  const dt = pin ? { getData: (t: string) => (t === 'text/plain' ? pin : '') } : held;
  if (LIKED.test([dt.getData('text/uri-list'), dt.getData('text/plain')].join(' '))) return spotify.newestLiked(LIKED_MOST);
  const { songs, albums } = dropped(dt);
  const lists = [...new Set([dt.getData('text/uri-list'), dt.getData('text/plain')].join(' ').match(/playlist[/:][A-Za-z0-9]+/g) ?? [])].map((p) => `spotify:playlist:${p.slice(9)}`);
  const inAlbums = Promise.all(albums.map((a) => spotify.album(a).then((x) => [...x.songs].sort((p, q) => p.disc - q.disc || p.n - q.n).map((t) => t.uri))));
  const inLists = songs.length || albums.length ? [] : Promise.all(lists.map((l) => spotify.playlist(l).then((x) => x.songs.map((t) => t.uri))));
  return [...songs, ...(await inAlbums).flat(), ...(await inLists).flat()];
}

export function startQueueDrop(spotify: SpotifyAdapter): Unsubscribe {
  let place: HTMLElement | null = null;
  let on: Element | null = null;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  /** lifted from the player itself (Spotify's bar lets its song be dragged): let go there by a slip, it's not queued */
  let own = false;
  /** what's dragged is an artist, a show or a folder, read as the drag starts (later the browser tells only the kinds
   *  of data): nothing to queue, so the player doesn't offer */
  let unfit = false;

  const over = () => {
    clearTimeout(quiet);
    place?.remove();
    place = on = null;
  };
  /** the half of the player that plays next is under the pointer: the left one, or the upper one of the tall sidebar */
  const atNext = (e: DragEvent) => {
    const r = place?.classList.contains('has-halves') && place.getBoundingClientRect();
    return !!r && (r.width > r.height ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2);
  };
  /** the line round the player, once a drag */
  const show = () => {
    const player = [...document.querySelectorAll<HTMLElement>(PLAYER)].find((el) => el.offsetWidth && el.offsetHeight);
    if (!player) return;
    const r = player.getBoundingClientRect();
    place = document.createElement('div');
    place.className = 'nib-to-queue';
    const halves = !!spotify.queue().queued.length;
    place.classList.toggle('has-halves', halves);
    place.classList.toggle('is-tall', r.height >= r.width);
    for (const says of halves ? ['Play next', 'Add to the queue'] : ['Drop to add to the queue']) place.append(Object.assign(document.createElement('span'), { textContent: says }));
    Object.assign(place.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.appendChild(place);
  };
  const takes = (e: DragEvent) => {
    if (own || unfit) return false;
    const types = e.dataTransfer?.types ?? [];
    return TELLING.some((t) => types.includes(t));
  };
  const playerAt = (e: Event) => (e.target instanceof Element ? e.target.closest(PLAYER) : null);

  const dragstart = (e: DragEvent) => {
    own = !!playerAt(e);
    unfit = false;
  };
  /** (after whoever fills the drag) */
  const filled = (e: DragEvent) => {
    const said = saidIn(e.dataTransfer);
    unfit = SPOTIFYS.test(said) && !FITS.test(said);
  };
  const dragend = () => {
    own = unfit = false;
    over();
  };
  const dragover = (e: DragEvent) => {
    if (!takes(e)) return;
    clearTimeout(quiet);
    quiet = setTimeout(over, QUIET_MS);
    if (!place) show();
    const at = playerAt(e);
    if (at !== on) {
      on = at;
      place?.classList.toggle('is-over', !!at);
    }
    if (!at) return;
    const next = atNext(e);
    if (next !== place?.classList.contains('is-next')) place?.classList.toggle('is-next', next);
    e.preventDefault();
    e.stopPropagation();
    // (a pin may only be moved, says the 2D view: it stays where it is all the same)
    e.dataTransfer!.dropEffect = e.dataTransfer!.types.includes(PIN_DRAG) ? 'move' : 'copy';
  };
  const drop = async (e: DragEvent) => {
    const here = takes(e) && playerAt(e);
    const next = atNext(e);
    over();
    if (!here) return;
    e.preventDefault();
    e.stopPropagation();
    // (what it carries can only be read now)
    const asked = songsIn(spotify, e.dataTransfer!);
    const said = saidIn(e.dataTransfer);
    // (a long playlist takes a moment to read)
    const slow = setTimeout(() => offer({ what: 'queueing', text: 'Adding to the queue…' }), SLOW_MS);
    try {
      const uris = await asked;
      if (!uris.length) {
        // (an artist, a show, a folder; an empty playlist. Something that isn't Spotify's at all: nothing said)
        if (SPOTIFYS.test(said)) offer({ what: 'queued 0', text: FITS.test(said) ? 'No songs in that to queue' : 'Songs, albums and playlists can go in the queue' });
        return;
      }
      const text = LIKED.test(said) && uris.length > 1 ? `Your ${uris.length} newest liked songs added to the queue` : uris.length === 1 ? 'Added to the queue' : `${uris.length} songs added to the queue`;
      await queueUp(spotify, uris, text, next ? (uris.length === 1 ? 'Plays next' : `${uris.length} songs play next`) : undefined);
    } catch {
      offer({ what: 'queued', text: "Couldn't add that to the queue" });
    } finally {
      clearTimeout(slow);
    }
  };
  window.addEventListener('dragover', dragover, true);
  window.addEventListener('drop', drop, true);
  window.addEventListener('dragstart', dragstart, true);
  window.addEventListener('dragstart', filled);
  window.addEventListener('dragend', dragend, true);
  return () => {
    over();
    window.removeEventListener('dragover', dragover, true);
    window.removeEventListener('drop', drop, true);
    window.removeEventListener('dragstart', dragstart, true);
    window.removeEventListener('dragstart', filled);
    window.removeEventListener('dragend', dragend, true);
  };
}
