// Nibify's full-screen player (#10, parts/FullScreen.svelte): opened from the sidebar's record, its ⤢ and its
// lyrics button, and from Spotify's own full-screen buttons; Esc or ✕ closes it. It is
// mounted only while open, so it reads Spotify only then. Closing, it sinks away (`nib-leaving`, its CSS) before it
// goes; opened again meanwhile, it goes at once. Once it covers the window, Spotify's views behind it sleep (`nib-asleep`:
// neither styled nor drawn), so a new song's colours aren't faded across a window nobody sees; they wake as it closes.
import { flushSync, mount, unmount } from 'svelte';
import { settings } from './settings.svelte';
import FullScreen from '../parts/FullScreen.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

let opener: (() => void) | null = null;

/** Spotify's views that sleep behind it: those the window's own grid gives their size */
const BEHIND = '.Root__main-view, .Root__right-sidebar, .Root__nav-bar, .Root__now-playing-bar, .Root__globalNav, .Root__top-bar';

const OURS = '.Root__right-sidebar .nib-np-deck';

/** Puts them to sleep, each held at the size it has; what it returns wakes them. */
function sleepBehind(): () => void {
  // (Spotify's panel stays up where its Canvas is shown again here: asleep, it may hold it still. What's nibify's in it sleeps)
  const canvas = settings.fullCanvas !== 'off';
  const views = [...document.querySelectorAll<HTMLElement>(canvas ? `${BEHIND.replace('.Root__right-sidebar, ', '')}, ${OURS}` : BEHIND)].map((view) => ({ view, size: `${view.clientWidth}px ${view.clientHeight}px` }));
  for (const { view, size } of views) {
    view.style.containIntrinsicSize = size;
    // (the one a music video is lifted out of stays up: asleep, the video isn't drawn either, lib/film.ts)
    view.dataset.nibBehind = '';
    if (!view.querySelector('.nib-film')) view.classList.add('nib-asleep');
  }
  return () => {
    for (const { view } of views) {
      view.classList.remove('nib-asleep');
      delete view.dataset.nibBehind;
      view.style.containIntrinsicSize = '';
    }
  };
}

/** Opens the full-screen player, where startFullScreen has put it in place (a no-op before). */
export const openFullScreen = (): void => opener?.();

export function startFullScreen(spotify: SpotifyAdapter, { tickMs = 250 } = {}): Unsubscribe {
  let shown: { host: HTMLElement; app: ReturnType<typeof mount>; back: Element | null } | null = null;
  let wake: (() => void) | null = null;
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
    wake?.();
    wake = null;
    document.body.classList.remove('nib-full', 'nib-watch');
    host.classList.add('nib-leaving');
    host.inert = true;
    // back where you were, while it sinks away (last: it has the page laid out, once for all of the above)
    if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    // (its own sinking alone: the record in it turns for as long as music plays, and would keep it here, unseen, for good)
    const sinking = host.firstElementChild?.getAnimations?.() ?? [];
    if (!sinking.length) return gone();
    void Promise.all(sinking.map((a) => a.finished)).then(gone, gone);
  };
  /** A music video is on, in Spotify's own big view: out of its way, Spotify awake again; and back once it's over. */
  const aside = (yes: boolean) => {
    if (!shown) return;
    const { host } = shown;
    document.body.classList.toggle('nib-full', !yes);
    document.body.classList.toggle('nib-watch', yes);
    host.classList.toggle('nib-aside', yes);
    wake?.();
    wake = yes ? null : sleepBehind();
  };
  const open = () => {
    leaving?.();
    if (shown) return;
    const host = document.createElement('div');
    host.id = 'nibify-full';
    document.body.appendChild(host);
    document.body.classList.add('nib-full');
    shown = { host, back: document.activeElement, app: mount(FullScreen, { target: host, props: { spotify, tickMs, onclose: close, onaside: aside } }) };
    // (now, so the focus is on its ✕ and Esc is caught before anything else can act on it)
    flushSync();
    // (once it has risen: until then they show through it)
    const mine = shown;
    const rising = host.firstElementChild?.getAnimations?.() ?? [];
    void Promise.all(rising.map((a) => a.finished)).then(
      () => void (shown === mine && !wake && !host.classList.contains('nib-aside') && (wake = sleepBehind())),
      () => {},
    );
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
