// A press on an open record's cover (parts/AlbumDrop.svelte) does what a press on it does on Spotify's own page: an album's
// (or someone else's playlist's) shows large, your own playlist's opens Spotify's "Edit details", name, words and picture.
//
// That window is Spotify's, and nothing says how to open it but its own buttons. So it's opened by one of them: the item in
// the playlist's own menu, which nibify opens out of sight and presses; where there's none, the cover on its own page.
import { shows } from './onTop';
import { mount, unmount } from 'svelte';
import BigCover from '../parts/BigCover.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';
import { pageOf } from './uri';

let away: (() => void) | null = null;
export function showCover(url: string, name: string, from: Element): void {
  away?.();
  const host = document.createElement('div');
  document.body.append(host);
  const close = () => {
    if (away !== close) return;
    away = null;
    void unmount(app);
    host.remove();
  };
  away = close;
  const app = mount(BigCover, { target: host, props: { url, name, from: from.getBoundingClientRect(), onclose: close } });
}

const EDITS = /^(edit details|rediger (detaljer|opplysninger|informasjon)|redigera information|rediger oplysninger)$/i;
const QUIET = 'nib-menu-quiet';
let how = '(not yet)';
/** How "Edit details" was opened last, for the Report. */
export const editReport = (): string => how;

const seek = async <T>(find: () => T | null | undefined, ms: number): Promise<T | null> => {
  const until = performance.now() + ms;
  for (;;) {
    const it = find();
    if (it) return it;
    if (performance.now() > until) return null;
    await new Promise((r) => setTimeout(r, 30));
  }
};
const dialog = () => shows('[role="dialog"][aria-modal="true"], .main-playlistEditDetailsModal-container, .GenericModal');

/** Opens Spotify's own "Edit details" of a playlist of yours. False: neither way was there. */
export async function editDetails(spotify: SpotifyAdapter, uri: string, at: Element): Promise<boolean> {
  if (document.body.classList.contains(QUIET)) return true;
  if (document.querySelector('[data-nib-menu-host]')) {
    document.body.classList.add(QUIET);
    try {
      const { left, top } = at.getBoundingClientRect();
      window.dispatchEvent(new CustomEvent('nibify:menu', { detail: { uri, x: Math.max(1, left), y: Math.max(1, top) } }));
      const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((i) => i.closest('[data-tippy-root], #context-menu, [role="menu"]'));
      const item = await seek(() => items().find((i) => EDITS.test(i.textContent?.trim() ?? '')), 1500);
      if (item) {
        item.click();
        if (await seek(dialog, 1500)) {
          how = "by its menu's Edit details";
          return true;
        }
        how = "its menu's Edit details opened nothing";
      } else how = `no Edit details in its menu (${items().length} items)`;
      window.dispatchEvent(new CustomEvent('nibify:menu-close'));
    } finally {
      document.body.classList.remove(QUIET);
    }
  } else how = 'no menu to open';
  const page = pageOf(uri);
  if (!page) return false;
  spotify.navigate(page);
  const button = await seek(() => document.querySelector<HTMLElement>('.Root__main-view :is(button.main-entityHeader-imageContainer, .main-entityHeader-imageContainer button)'), 5000);
  button?.click();
  const open = !!button && !!(await seek(dialog, 1500));
  how += open ? '; by the cover on its page' : '; nor by the cover on its page';
  return open;
}
