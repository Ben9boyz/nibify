// Nibify's full-screen player (#10, parts/FullScreen.svelte): opened from the sidebar's record, its ⤢ and its
// lyrics button, and from Spotify's own full-screen buttons; Esc, ✕ or a click on the empty room closes it. It is
// mounted only while open, so it reads Spotify only then. Closing, it sinks away (`nib-leaving`, its CSS) before it
// goes; opened again meanwhile, it goes at once.
import { flushSync, mount, unmount } from 'svelte';
import FullScreen from '../parts/FullScreen.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

let opener: (() => void) | null = null;

/** Opens the full-screen player, where startFullScreen has put it in place (a no-op before). */
export const openFullScreen = (): void => opener?.();

export function startFullScreen(spotify: SpotifyAdapter, { tickMs = 250 } = {}): Unsubscribe {
  let shown: { host: HTMLElement; app: ReturnType<typeof mount>; back: Element | null } | null = null;
  let leaving: (() => void) | null = null;
  const close = () => {
    if (!shown) return;
    const { host, app, back } = shown;
    shown = null;
    const gone = () => {
      if (leaving !== gone) return;
      leaving = null;
      void unmount(app);
      host.remove();
    };
    leaving = gone;
    document.body.classList.remove('nib-full');
    // back where you were, while it sinks away
    if (back instanceof HTMLElement && back.isConnected) back.focus();
    host.classList.add('nib-leaving');
    host.inert = true;
    const sinking = host.getAnimations?.({ subtree: true }) ?? [];
    if (!sinking.length) return gone();
    void Promise.all(sinking.map((a) => a.finished)).then(gone, gone);
  };
  const open = () => {
    leaving?.();
    if (shown) return;
    const host = document.createElement('div');
    host.id = 'nibify-full';
    document.body.appendChild(host);
    document.body.classList.add('nib-full');
    shown = { host, back: document.activeElement, app: mount(FullScreen, { target: host, props: { spotify, tickMs, onclose: close } }) };
    // (now, so the focus is on its ✕ and Esc is caught before anything else can act on it)
    flushSync();
  };
  opener = open;
  const offButton = spotify.onFullScreenButton(() => (shown ? close() : open()));
  return () => {
    offButton();
    close();
    leaving?.();
    if (opener === open) opener = null;
  };
}
