// The next covers, read while the song playing plays: the cover itself, its colours, its blurred picture and its record's
// pressing (coverColours.ts, pressing.ts) are there when the song changes, so the room fades at once and the record is
// itself from its first turn, with nothing left to work out in the moment everything moves. The two next ones: skipping
// on finds the second there too. Done when the window has nothing else to do, not while it's hidden.
import { coverNow, sceneAhead } from './room.svelte';
import { barCoverAhead } from './barCover';
import { biggerCover, coverHttps, midCover } from './imageUrl';
import { pointing } from './pointed';
import { isDrawn, pressingAhead } from './pressing';
import { settings } from './settings.svelte';
import { shuffledPress } from './shuffled';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

/** a song just begun has its own things to settle first; skipping through songs, none is read ahead */
const WAIT_MS = 1500;
/** covers read ahead, and how far down the queue they're looked for (a record going on is passed by) */
const COVERS = 2;
const SONGS = 12;

/** a song in a list */
const ROWS = ":is(.nib-drop, .nib-pull) :is(.song, li), [data-testid='tracklist-row']";
/** … and what else has a cover and plays when it's pressed: a card, a pinned one, a song in full screen's queue */
const PLAYS = `${ROWS}, .acc-card, .acc-tile, #nibify-full li, [role='listitem'], [data-testid*='card'], [role='row']`;

/** the picture itself in the browser's keeping, as the sleeve asks for it (Cover.svelte, `cors`) */
function fetchPicture(url: string): void {
  if (typeof Image !== 'function') return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
}

export function startAhead(spotify: SpotifyAdapter, { read = coverNow, waitMs = WAIT_MS } = {}): Unsubscribe {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let turns = 0;
  const had = new Set<string>();
  const picture = (url: string) => {
    if (had.has(url)) return;
    if (had.size > 40) had.clear();
    had.add(url);
    const https = coverHttps(url) ?? url;
    fetchPicture(https);
    const mid = midCover(https);
    if (mid && mid !== https) fetchPicture(mid);
  };
  const go = async () => {
    if (document.hidden) return;
    const { queued, nextFrom } = spotify.queue();
    const playing = spotify.nowPlaying().track?.coverUrl;
    const next = new Set([...queued.slice(0, SONGS), ...nextFrom.slice(0, SONGS)].slice(0, SONGS).map((e) => e.track.coverUrl));
    for (const url of next) barCoverAhead(url);
    const turn = ++turns;
    let first = true;
    for (const url of [...next].filter((u) => u && u !== playing).slice(0, COVERS) as string[]) {
      // (the song changed meanwhile, or the queue: that one looks again)
      if (turn !== turns) return;
      picture(url);
      const look = await read(url).catch(() => null);
      // (the very next one's alone: each is a large picture)
      if (first && look?.lights && turn === turns) await sceneAhead(look);
      first = false;
      const press = settings.press === 'random' ? shuffledPress(url) : settings.press;
      const now = spotify.nowPlaying().track?.coverUrl;
      if (look?.palette && now && isDrawn(press)) await pressingAhead(press, look.palette, url, now);
    }
  };
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => void go(), { timeout: 4000 }) : void go()), waitMs);
  };
  // A song pointed at in a list, nibify's or Spotify's, may be the next one of all, and nothing of it was there yet: its cover
  // and colours came up to 2 s after it. (By the little cover on its row; one without is on an album, whose cover is there.)
  const row = pointing();
  let on: Element | null = null;
  const onOver = (e: PointerEvent) => {
    const song = e.target instanceof Element ? e.target.closest(ROWS) : null;
    if (song === on) return;
    on = song;
    row.away();
    const url = biggerCover(song?.querySelector('img')?.src);
    if (!url || e.buttons) return;
    row.at(() => {
      if (url === spotify.nowPlaying().track?.coverUrl) return;
      barCoverAhead(url);
      picture(url);
      read(url).catch(() => null);
    });
  };
  // (pressed, it's most likely the next thing playing: read before Spotify has even begun it)
  const onDown = (e: PointerEvent) => {
    const imgs = e.button || !(e.target instanceof Element) ? undefined : e.target.closest(PLAYS)?.querySelectorAll('img');
    const url = imgs?.length === 1 ? biggerCover(imgs[0]!.src) : null;
    if (!url || url === spotify.nowPlaying().track?.coverUrl) return;
    barCoverAhead(url, true);
    picture(url);
    read(url).catch(() => null);
  };
  document.addEventListener('pointerover', onOver, { passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true, capture: true });
  const offs = [spotify.onSongChange(soon), spotify.onQueueChange(soon)];
  soon();
  return () => {
    clearTimeout(timer);
    row.away();
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointerdown', onDown, true);
    for (const off of offs) off();
  };
}
