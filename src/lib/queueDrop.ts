// Songs, an album or a playlist dropped on the player go into the queue: on Spotify's bar at the bottom, or on nibify's
// sidebar. While something that can go there is dragged the player has a line round it; held over it, it says what
// letting go does. Said with Undo beside it afterwards (undo.ts).
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { DRAG_TYPES, dropped } from './drop';
import { offer } from './undo';

const PLAYER = '.Root__now-playing-bar, footer[data-testid="now-playing-bar"], #nibify-sidebar';
/** (not text/plain alone: that's a row of nibify's own queue being moved, or any words at all) */
const TELLING = DRAG_TYPES.filter((t) => t !== 'text/plain');
const PIN_DRAG = 'application/x-accueil-pin';
/** no word of the drag for so long: it's over (what's dragged may be gone, and then nothing says so) */
const QUIET_MS = 900;

/** The songs in what was dropped, in order: an album's disc by disc, a playlist's as it is. */
async function songsIn(spotify: SpotifyAdapter, dt: DataTransfer): Promise<string[]> {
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

  const over = () => {
    clearTimeout(quiet);
    place?.remove();
    place = on = null;
  };
  /** the line round the player, once a drag */
  const show = () => {
    const player = [...document.querySelectorAll<HTMLElement>(PLAYER)].find((el) => el.offsetWidth && el.offsetHeight);
    if (!player) return;
    const r = player.getBoundingClientRect();
    place = document.createElement('div');
    place.className = 'nib-to-queue';
    place.append(Object.assign(document.createElement('span'), { textContent: 'Drop to add to the queue' }));
    Object.assign(place.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.appendChild(place);
  };
  const takes = (e: DragEvent) => {
    const types = e.dataTransfer?.types ?? [];
    return TELLING.some((t) => types.includes(t)) && !types.includes(PIN_DRAG);
  };
  const playerAt = (e: Event) => (e.target instanceof Element ? e.target.closest(PLAYER) : null);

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
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer!.dropEffect = 'copy';
  };
  const drop = async (e: DragEvent) => {
    const here = takes(e) && playerAt(e);
    over();
    if (!here) return;
    e.preventDefault();
    e.stopPropagation();
    // (what it carries can only be read now)
    const asked = songsIn(spotify, e.dataTransfer!);
    const had = new Set(spotify.queue().queued.map((q) => q.uid));
    try {
      const uris = await asked;
      if (!uris.length) return;
      await spotify.addToQueue(uris);
      const text = uris.length === 1 ? 'Added to the queue' : `${uris.length} songs added to the queue`;
      offer({ what: `queued ${uris.length}`, text, undone: 'Taken out of the queue again', sorry: "They're no longer in the queue", back: () => takeOut(spotify, new Set(uris), had) });
    } catch {
      offer({ what: 'queued', text: "Couldn't add that to the queue" });
    }
  };
  window.addEventListener('dragover', dragover, true);
  window.addEventListener('drop', drop, true);
  window.addEventListener('dragend', over, true);
  return () => {
    over();
    window.removeEventListener('dragover', dragover, true);
    window.removeEventListener('drop', drop, true);
    window.removeEventListener('dragend', over, true);
  };
}

/** Spotify shows only the beginning of a long queue: what's taken out makes room for the rest to show. */
async function takeOut(spotify: SpotifyAdapter, uris: Set<string>, had: Set<string>): Promise<void> {
  const mine = () => spotify.queue().queued.filter((q) => !had.has(q.uid) && uris.has(q.track.uri));
  let found = mine();
  if (!found.length) throw new Error('none of them there');
  for (let i = 0; found.length && i < 40; i++) {
    for (const q of found) await spotify.removeFromQueue(q.uid);
    await new Promise((r) => setTimeout(r, 120));
    found = mine();
  }
}
