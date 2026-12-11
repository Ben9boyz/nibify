// Spotify's own album, playlist and artist pages, in a floating sleeve over the room, as nibify's own pulled-out
// sleeve was: the body class nib-sleeve (the look is in nibify.css), and a ✕ in its corner. ✕ and Esc close it,
// which is Spotify's own Back, so it goes back to where it opened from, the 2D view or anywhere else. On an album
// or a playlist, the header's cover becomes nibify's own sleeve with its record (parts/PageSleeve.svelte).
import { mount, unmount } from 'svelte';
import PageSleeve from '../parts/PageSleeve.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { keepInside } from '../spotify/keep';
import { LANDING } from './fly';

const PAGES = /^\/(album|playlist|artist)\//;

export function startSleeve(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'nib-sleeve-x';
  x.setAttribute('aria-label', 'Close');
  x.title = 'Close (Esc)';
  x.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // Back, unless Spotify opened right on this page (a spotify: link) and there is nothing to go back to: then home
  let moved = false;
  const close = () => (moved ? spotify.back() : spotify.navigate('/'));
  x.addEventListener('click', close);

  // the header's cover, dressed as nibify's sleeve; looked for again as React draws the page
  let dressed: { spot: Element; host: HTMLElement; app: ReturnType<typeof mount> } | null = null;
  const undress = () => {
    if (!dressed) return;
    void unmount(dressed.app);
    dressed.host.remove();
    dressed.spot.classList.remove('nib-has-sleeve');
    dressed = null;
  };
  const dress = () => {
    const [, kind, id] = spotify.location().match(/^\/(album|playlist)\/([^/?#]+)/) ?? [];
    const cover = kind ? LANDING.cover.map((s) => document.querySelector(`.Root__main-view ${s}`)).find(Boolean) : null;
    const spot = cover?.tagName === 'IMG' ? cover.parentElement : cover;
    if (dressed && (dressed.spot !== spot || !dressed.host.isConnected)) undress();
    if (!spot || dressed) return;
    const img = spot.querySelector('img') ?? (cover as HTMLImageElement | null);
    const image = img?.currentSrc || img?.getAttribute('src') || null;
    const title = document.querySelector(`.Root__main-view :is(${LANDING.name.join(', ')})`)?.textContent?.trim() ?? '';
    const host = document.createElement('span');
    host.className = 'nib-page-sleeve';
    spot.classList.add('nib-has-sleeve');
    spot.appendChild(host);
    dressed = { spot, host, app: mount(PageSleeve, { target: host, props: { spotify, uri: `spotify:${kind}:${id}`, image, title } }) };
  };
  const dressTimer = setInterval(dress, everyMs);

  let keep: Unsubscribe | null = null;
  const show = (path: string) => {
    undress();
    const on = PAGES.test(path);
    document.body.classList.toggle('nib-sleeve', on);
    if (on && !keep) keep = keepInside(x, () => document.querySelector('.Root__main-view'), { everyMs });
    if (!on && keep) {
      keep();
      keep = null;
    }
    if (on) dress();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !document.body.classList.contains('nib-sleeve')) return;
    const t = e.target as Element | null;
    if (t?.closest?.('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]')) return;
    e.preventDefault();
    close();
  };
  show(spotify.location());
  const off = spotify.onNavigate((path) => {
    moved = true;
    show(path);
  });
  window.addEventListener('keydown', onEsc);
  return () => {
    off();
    clearInterval(dressTimer);
    undress();
    window.removeEventListener('keydown', onEsc);
    keep?.();
    document.body.classList.remove('nib-sleeve');
  };
}
