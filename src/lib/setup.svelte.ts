// The setup as nibify starts for the first time (the owner's ask), so what can be changed is known: the colours, Home, the
// turntable, the player. Shown once on this computer; Settings → Help opens it again.
import { mount, unmount } from 'svelte';
import Setup from '../parts/Setup.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

const KEY = 'nibify:setup';
/** Spotify's window has drawn itself by then */
const SETTLED_MS = 1500;

export const setup = $state({ open: false });

const seen = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // (nothing can be kept: it would come every time)
    return true;
  }
};
export function openSetup(): void {
  setup.open = true;
}
/** Closed, by whichever way: what was picked stays, and it doesn't come by itself again. */
export function closeSetup(): void {
  setup.open = false;
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // (no storage)
  }
}

export function startSetup(spotify: SpotifyAdapter): Unsubscribe {
  const host = document.createElement('div');
  host.id = 'nibify-setup';
  document.body.appendChild(host);
  const app = mount(Setup, { target: host, props: { spotify } });
  const first = seen() ? undefined : setTimeout(openSetup, SETTLED_MS);
  return () => {
    clearTimeout(first);
    setup.open = false;
    void unmount(app);
    host.remove();
  };
}
