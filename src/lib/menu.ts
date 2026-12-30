// Right-click on Nibify's own rows opens Spotify's own menu for that song, album or playlist. Spotify's menus are
// React and need Spotify's React around them, so the 2D view (compact) hosts them: its NibifyMenuHost answers the
// window event nibify:menu { uri, x, y } (see vendor/spicetify-compact/NIBIFY-CHANGES.md). Where nothing hosts
// them, the right-click is left alone.
// A song in a playlist is asked for with the playlist too (`within`), in the words Spotify's own song menu takes them
// (its TrackMenu, Spotify 1.3.13): it then has all it has in Spotify's own playlist, "Remove from this playlist" too.
//
// Which menu Spotify then draws is up to its version, and not each has "Remove from this playlist": where it's missing
// from the menu of a song that may be taken out, nibify puts it there itself (`fillIn`, called by menus.ts as a menu
// opens), as one more of that menu's own rows. So too "Go to album", under "Go to artist".
import type { AlbumSong } from '../spotify/adapter';

export interface Within {
  uid?: string;
  contextUri: string;
  contextName?: string;
  albumUri?: string;
  artists?: { name: string; uri: string }[];
  canBeRemovedFromPlaylist: boolean;
  removePlaylistItems?: () => void;
  /** opens its album (nibify's own item, where Spotify's menu hasn't got one) */
  openAlbum?: () => void;
}
/** what Spotify's menu is told of a song in a playlist; `remove`: takes it out (not there: it may not be) */
export function within(list: { uri: string; name: string }, song: AlbumSong, remove?: () => void, openAlbum?: () => void): Within {
  let done = false;
  return {
    uid: song.uid,
    contextUri: list.uri,
    contextName: list.name,
    albumUri: song.album.uri || undefined,
    artists: song.artists.map(({ name, uri }) => ({ name, uri })),
    canBeRemovedFromPlaylist: !!remove,
    // (what it hands over isn't the same in every Spotify: which song it was opened on is known here. Once a menu)
    removePlaylistItems: remove && (() => void (done || ((done = true), remove()))),
    openAlbum: song.album.uri ? openAlbum : undefined,
  };
}

/** Opens Spotify's menu for `uri` where `e` happened; false (and `e` untouched) when no menu can be shown. */
export function spotifyMenu(uri: string, e: MouseEvent, song?: Within): boolean {
  if (!uri.startsWith('spotify:') || !document.querySelector('[data-nib-menu-host]')) return false;
  e.preventDefault();
  e.stopPropagation();
  asked = { uri, song, at: since(e) };
  window.dispatchEvent(new CustomEvent('nibify:menu', { detail: { uri, x: e.clientX, y: e.clientY, ...(song ? { song } : {}) } }));
  return true;
}

/** the last right-click in nibify's own rows, until its menu is there */
let asked: { uri: string; song?: Within; at: number } | null = null;
/** the last right-click: when it was heard (a busy window hears late), and when the menu's box was there, still empty */
let heard = 0;
let boxed = 0;
/** the menu open for a song in a playlist */
let current: { menu: Element; song: Within } | null = null;
/** the last right-click anywhere, until a menu is there: a cover's and Spotify's own are timed too, to compare with */
let pressed: { on: string; at: number } | null = null;
/** how long each took: until the menu was there, and until it was drawn */
const took: { on: string; ms: number; drawn: number; heard: number; box: number }[] = [];
export const menuReport = (): string => timesTold() + failuresTold();
/** what Spotify's menus that couldn't be drawn said (accueil's `MenuGuard`) */
const failuresTold = (): string =>
  Object.entries((window as unknown as { nibMenuErrors?: Record<string, string> }).nibMenuErrors ?? {})
    .map(([kind, why]) => `; the ${kind} menu can't be drawn: ${why}`)
    .join('');
const timesTold = (): string =>
  took.length ? took.map((t) => `${t.on} ${t.ms}/${t.drawn || '?'} ms (heard after ${t.heard}, its empty box after ${t.box})`).join(' | ') : '(none yet)';
/** when the button was pressed: a window busy with something else gets to it later, and that is waited for too */
const since = (e: MouseEvent) => (e.isTrusted && e.timeStamp > 0 ? e.timeStamp : performance.now());
export function rightClicked(e: MouseEvent): void {
  heard = performance.now();
  boxed = 0;
  if (!e.isTrusted) return;
  const t = e.target instanceof Element ? e.target : null;
  pressed = { on: t?.closest('.acc-page') ? 'a cover' : t?.closest('[id^="nibify"], .nib-drop, .nib-pull') ? 'in nibify' : "Spotify's own", at: since(e) };
}
/** what can be right-clicked and is worth marking: a song, a release, a cover */
const ROWS = ':is(.nib-drop, .nib-pull) .song, .nib-drop .card, .nib-pull .card, .acc-page :is(.acc-tile, .acc-card)';
let marked: Element | null = null;
/** The row or cover under a right-click is marked as the button goes down, and for as long as its menu may be open:
 *  Spotify's menus can be most of a second on their way, and it's seen at once that it was heard, and by what. The next
 *  press, Escape, or the window left, and it goes. */
export function markRow(e: Event): void {
  const right = e.type === 'contextmenu' || (e instanceof MouseEvent && e.type === 'pointerdown' && e.button === 2);
  if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return;
  // (Spotify's own row, right-clicked by nibify for a cover's menu: the cover keeps its mark)
  if (e.type === 'contextmenu' && !e.isTrusted) return;
  const row = right && e.target instanceof Element ? e.target.closest(ROWS) : null;
  if (row === marked) return;
  marked?.removeAttribute('data-nib-asked');
  row?.setAttribute('data-nib-asked', '');
  marked = row;
}
function note(on: string, at: number): void {
  pressed = null;
  const now = performance.now();
  if (now - at > SOON_MS) return;
  const one = { on, ms: Math.round(now - at), drawn: 0, heard: Math.max(0, Math.round(heard - at)), box: Math.max(0, Math.round((boxed || now) - at)) };
  took.push(one);
  if (took.length > 10) took.shift();
  requestAnimationFrame(() => requestAnimationFrame(() => (one.drawn = Math.round(performance.now() - at))));
}

const SOON_MS = 4000;
const REMOVES = /^(remove from (this )?playlist|fjern fra (denne )?spillelist(en|a)?)$/i;
const TO_ARTIST = /^(go to artists?|gå til artist(en|er)?)$/i;
const TO_ALBUM = /^(go to album|gå til album(et)?)$/i;
const BIN = '<path d="M5.25 3v-.917C5.25.933 6.183 0 7.333 0h1.334c1.15 0 2.083.933 2.083 2.083V3h4.75v1.5h-.972l-1.257 9.544A2.25 2.25 0 0 1 11.041 16H4.96a2.25 2.25 0 0 1-2.23-1.956L1.472 4.5H.5V3zm1.5-.917V3h2.5v-.917a.583.583 0 0 0-.583-.583H7.333a.583.583 0 0 0-.583.583M2.986 4.5l1.23 9.348a.75.75 0 0 0 .744.652h6.08a.75.75 0 0 0 .744-.652l1.23-9.348z"/>';

const itemsOf = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((i) => i.closest('[role="menu"]') === menu);
/** what an item says, without the letters of its shortcut */
export const says = (item: Element) => {
  const words = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  for (let t = words.nextNode() as Text | null; t; t = words.nextNode() as Text | null) if (t.data.trim()) return t.data.trim();
  return '';
};

/** One of Spotify's menus has opened, or been filled in further. */
export function fillIn(menu: Element): void {
  if (!boxed && (asked || pressed)) boxed = performance.now();
  if (asked && itemsOf(menu).length) {
    const { song, at } = asked;
    const ms = performance.now() - at;
    asked = null;
    current = null;
    if (ms > SOON_MS) return;
    if (song) current = { menu, song };
    const about = (window as unknown as { nibMenuUsed?: string }).nibMenuUsed ?? 'unknown';
    const how = !song ? '' : song.removePlaylistItems ? `, Remove: ${itemsOf(menu).some((i) => REMOVES.test(says(i))) ? "Spotify's own" : 'added by nibify'}` : ', in a playlist nibify thinks is not yours to change';
    note(`${song ? 'a song in a playlist' : 'in a record'} (${about}${how})`, at);
  } else if (pressed && itemsOf(menu).length) {
    note(pressed.on, pressed.at);
  }
  if (current?.menu !== menu) return;
  const { removePlaylistItems, openAlbum } = current.song;
  // (as one of its own rows: with an icon, and opening no list to the side)
  if (removePlaylistItems) add(menu, 'Remove from this playlist', REMOVES, removePlaylistItems, (items) => ({ after: items[0], as: items.find((i) => !opensList(i) && i.querySelector('svg') && !i.querySelector('img')) ?? items[0], icon: BIN }));
  if (openAlbum) {
    add(menu, 'Go to album', TO_ALBUM, openAlbum, (items) => {
      const artist = items.find((i) => TO_ARTIST.test(says(i)));
      return { after: artist, as: artist && opensList(artist) ? items.find((i) => !opensList(i) && !i.querySelector('svg')) : artist };
    });
  }
}
const opensList = (i: Element) => i.hasAttribute('aria-haspopup') || i.hasAttribute('aria-expanded');

/** One more item, unless the menu has it: put `after` one of its own, made `as` another. Spotify's own, come later: this
 *  one goes. */
function add(menu: Element, text: string, theirs: RegExp, run: () => void, place: (items: HTMLElement[]) => { after?: HTMLElement; as?: HTMLElement; icon?: string }): void {
  const items = itemsOf(menu);
  const mine = items.find((i) => i.dataset.nibItem === text);
  const has = items.some((i) => i.dataset.nibItem === undefined && theirs.test(says(i)));
  if (has || mine) return void (has && rowOf(mine)?.remove());
  const own = items.filter((i) => i.dataset.nibItem === undefined);
  const { after, as, icon } = place(own);
  const model = as && opensList(as) ? own.find((i) => !opensList(i)) : as;
  if (!model || !after) return;
  const row = rowOf(model)!.cloneNode(true) as HTMLElement;
  const item = row.matches('[role="menuitem"]') ? row : row.querySelector<HTMLElement>('[role="menuitem"]')!;
  item.dataset.nibItem = text;
  for (const el of [row, ...row.querySelectorAll('*')]) for (const a of ['id', 'aria-label', 'aria-labelledby', 'aria-keyshortcuts', 'aria-disabled', 'disabled']) el.removeAttribute(a);
  const words = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  let named = false;
  for (let t = words.nextNode() as Text | null; t; t = words.nextNode() as Text | null) {
    if (!t.data.trim()) continue;
    t.data = named ? '' : text;
    named = true;
  }
  const svg = item.querySelector('svg');
  if (svg && icon) {
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.innerHTML = icon;
  }
  const act = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    run();
    closeMenu(menu);
  };
  item.addEventListener('click', act);
  item.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && act(e));
  rowOf(after)!.after(row);
  requestAnimationFrame(() => intoView(menu));
}

/** Spotify put the menu where it fitted without the added rows: up a little, if its end is now below the window */
function intoView(menu: Element): void {
  if (!menu.isConnected) return;
  const box = menu.closest<HTMLElement>('[data-tippy-root]') ?? (menu as HTMLElement);
  const { top, bottom } = menu.getBoundingClientRect();
  const over = Math.min(bottom + 8 - innerHeight, top - 8);
  if (over > 0) box.style.translate = `0 ${(parseFloat(box.style.translate.split(' ')[1] ?? '') || 0) - over}px`;
}
const rowOf = (item: HTMLElement | undefined): HTMLElement | null => (item ? (item.closest('li') ?? item) : null);

/** Spotify's menu away: its host lets go of it; one that is still there gets the Escape key, meant for it alone. */
function closeMenu(menu: Element): void {
  current = null;
  window.dispatchEvent(new CustomEvent('nibify:menu-close'));
  setTimeout(() => {
    if (!menu.isConnected || !menu.getClientRects().length) return;
    const e = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
    // (nibify's own keys leave alone what has been dealt with: the record stays open)
    e.preventDefault();
    menu.dispatchEvent(e);
  }, 60);
}
