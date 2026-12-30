// Where a link to an album, a playlist or an artist leads, anywhere in Spotify: its search, its pages, its menus, the bar, the
// library. With nibify's Home (Settings → Home), into nibify: a record in nibify's own sleeve over the page you're at, an artist
// on nibify's page for them. With Spotify's Home, with "Links open in nibify" off, or for what nibify has no page for, Spotify's.
//
// Two ways in, as Spotify has two: a link pressed is heard on its way in, and a page Spotify opens by itself (a card, a menu's
// "Go to album") is asked about first (the adapter's guardPages). Only right after you pressed something: a page Spotify opens on
// its own accord is let be. nibify's own buttons for Spotify's page aren't asked about.
import { discographyOf } from './discography';
import { opensNow, settings } from './settings.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

/** `/album/ID`, `https://open.spotify.com/artist/ID?si=…`, `spotify:playlist:ID` → its uri; null for anything else, a page
 *  further in (`/artist/ID/discography/all`) included. */
export function recordIn(path: string): string | null {
  const [, kind, id] = /^(?:https:\/\/open\.spotify\.com)?(?:\/|spotify:)(album|playlist|artist)[/:]([A-Za-z0-9]+)\/?(?:[?#].*)?$/.exec(path) ?? [];
  return kind ? `spotify:${kind}:${id}` : null;
}

/** `/track/ID`: a song's name leads to a page of its own in Spotify. With links leading into nibify, its album is opened. */
const songIn = (path: string): string | null => {
  const id = /^(?:https:\/\/open\.spotify\.com)?(?:\/|spotify:)track[/:]([A-Za-z0-9]+)\/?(?:[?#].*)?$/.exec(path)?.[1];
  return id ? `spotify:track:${id}` : null;
};
/** the album a pressed song is on, as its row tells: its link to it, when there's just one */
function albumBy(el: Element | null): string | null {
  const row = el?.closest('[role="row"], [data-testid="tracklist-row"], [data-testid="now-playing-widget"], li');
  const on = new Set([...(row?.querySelectorAll('a[href*="/album/"]') ?? [])].map((a) => recordIn(a.getAttribute('href') ?? '')));
  return on.size === 1 ? [...on][0]! : null;
}
/** Opens the album of a song in nibify, asking Spotify which that is if need be; its own page for the song when that's no use.
 *  False: links don't lead here. */
function openSong(spotify: SpotifyAdapter, song: string, path: string, el: Element | null, from: Element | null): boolean {
  if (!linksHere('spotify:album:any')) return false;
  const there = albumBy(el);
  if (there && openInNibify(spotify, there, from)) return true;
  void spotify
    .albumOfSong(song)
    .catch(() => null)
    .then((album) => (album && openInNibify(spotify, album, from?.isConnected ? from : null)) || spotify.navigate(path));
  return true;
}

/** What drop.ts is asked: a record in the sleeve, from there. It says yes by preventDefault. */
export const OPEN = 'nibify:open-record';
export interface OpenRecord {
  uri: string;
  from: HTMLElement | null;
}

/** whether a link to that record opens it in nibify */
export const linksHere = (uri: string): boolean => settings.home === 'nibify' && settings.nibLinks && /^spotify:(album|playlist):/.test(uri) && opensNow(uri) !== 'page';

/** Opens it in nibify, when links lead there. False: Spotify's page is the place for it. */
export function openInNibify(spotify: SpotifyAdapter, uri: string, from: Element | null = null): boolean {
  if (settings.home !== 'nibify' || !settings.nibLinks) return false;
  const artist = discographyOf(uri);
  if (artist) {
    if (spotify.location() !== artist) spotify.navigate(artist);
    return true;
  }
  // (Spotify's own page was chosen for albums: for these too)
  if (!linksHere(uri)) return false;
  return !window.dispatchEvent(new CustomEvent<OpenRecord>(OPEN, { cancelable: true, detail: { uri, from: from instanceof HTMLElement ? from : null } }));
}

const MENU = '[role="menu"], [data-tippy-root], #context-menu';
/** nibify's own places, which know where theirs lead */
const OWN = '.nib-drop, .nib-pull, .acc-page, #nibify-full, #nibify-settings-panel';
/** how long after a press the page it opens may take to be asked for */
const PRESS_MS = 1500;

/** What stands for the record where it was pressed: the picture beside the name, if there's one. */
function pictureBy(el: Element | null): HTMLElement | null {
  const place = el?.closest('a, button, [role="button"], [role="row"], [role="gridcell"], [role="listitem"], li, [data-testid*="card"], [class*="card" i]');
  for (let at: Element | null | undefined = place, up = 0; at && up < 3; at = at.parentElement, up++) {
    const pics = at.querySelectorAll('img');
    if (pics.length === 1) return pics[0]!;
    if (pics.length > 1) return null;
  }
  return null;
}

export function startLinks(spotify: SpotifyAdapter): Unsubscribe {
  let pressed: { el: Element | null; at: number } = { el: null, at: -Infinity };
  const onPress = (e: Event) => {
    if (!e.isTrusted && !(e instanceof MouseEvent && e.type === 'click')) return;
    if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return;
    pressed = { el: e.target instanceof Element ? e.target : null, at: performance.now() };
  };
  const onClick = (e: MouseEvent) => {
    onPress(e);
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    const t = e.target instanceof Element ? e.target : null;
    const a = t?.closest<HTMLAnchorElement>('a[href]');
    // (a menu closes itself once its item is pressed, so that's left to it, and asked about as the page is opened)
    if (!a || a.closest(OWN) || a.closest(MENU)) return;
    const path = a.getAttribute('href') ?? '';
    const uri = recordIn(path);
    const song = uri ? null : songIn(path);
    if (song ? !openSong(spotify, song, path, a, pictureBy(a)) : !uri || !openInNibify(spotify, uri, pictureBy(a))) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const off = spotify.guardPages((path) => {
    const uri = recordIn(path);
    const song = uri ? null : songIn(path);
    if ((!uri && !song) || performance.now() - pressed.at > PRESS_MS) return true;
    const { el } = pressed;
    const menu = !!el?.closest(MENU);
    if (song || !uri) return !openSong(spotify, song!, path, menu ? null : el, menu ? null : pictureBy(el));
    // (a menu opens a playlist when it has just made one: that's to be filled on Spotify's page)
    if (menu && uri.startsWith('spotify:playlist:')) return true;
    return !openInNibify(spotify, uri, menu ? null : pictureBy(el));
  });
  window.addEventListener('pointerdown', onPress, true);
  window.addEventListener('keydown', onPress, true);
  document.addEventListener('click', onClick, true);
  return () => {
    off();
    window.removeEventListener('pointerdown', onPress, true);
    window.removeEventListener('keydown', onPress, true);
    document.removeEventListener('click', onClick, true);
  };
}
