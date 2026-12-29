// Settings → 2D covers, on the page: how many playlists and how many albums to a row (data-nib-playlists-row and
// data-nib-albums-row, with their counts as --nib-playlists-row and --nib-albums-row, on the root; nothing for as many
// as fit; data-nib-rows-linked while the two are kept the same) and where the names go (.nib-names-over). The look is
// nibify.css's. When a count changes, the covers on screen glide to their new places.
import { untrack } from 'svelte';
import { settings } from '../lib/settings.svelte';

const GRIDS = '.acc-page :is(.acc-grid, .acc-tiles) > *';
/** more than this on screen are swapped at once: gliding them all would stutter */
const MOST = 160;
const flying = new WeakMap<Element, Animation>();

/** Where the covers on screen are now, mid-glide included. */
function places(): Map<HTMLElement, DOMRect> {
  const seen = new Map<HTMLElement, DOMRect>();
  if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return seen;
  for (const el of document.querySelectorAll<HTMLElement>(GRIDS)) {
    const r = el.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < innerHeight) seen.set(el, r);
  }
  return seen.size > MOST ? new Map() : seen;
}

/** Glides each cover from where it was to where it lies now (opacity and position alone: `translate` and `scale` leave its tilt be). */
function glide(from: Map<HTMLElement, DOMRect>): void {
  for (const el of from.keys()) flying.get(el)?.cancel();
  const to = [...from].map(([el, was]) => [el, was, el.getBoundingClientRect()] as const);
  for (const [el, a, b] of to) {
    if (!b.width || !el.animate) continue;
    const x = a.left + a.width / 2 - b.left - b.width / 2;
    const y = a.top + a.height / 2 - b.top - b.height / 2;
    if (Math.abs(x) + Math.abs(y) < 1) continue;
    flying.set(el, el.animate([{ translate: `${x}px ${y}px`, scale: String(a.width / b.width) }, { translate: '0 0', scale: '1' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }));
  }
}

/** `lined`: the line round covers was switched on or off. */
export function startGridLook(lined: () => void = () => {}): () => void {
  const root = document.documentElement;
  const row = (kind: 'playlists' | 'albums', n: number) => {
    const key = kind === 'playlists' ? 'nibPlaylistsRow' : 'nibAlbumsRow';
    if (n) {
      root.dataset[key] = String(n);
      root.style.setProperty(`--nib-${kind}-row`, String(n));
    } else {
      delete root.dataset[key];
      root.style.removeProperty(`--nib-${kind}-row`);
    }
  };
  const lay = (playlists: number, albums: number, linked: boolean) => {
    row('playlists', playlists);
    row('albums', albums);
    root.toggleAttribute('data-nib-rows-linked', linked);
  };
  let first = true;
  const stop = $effect.root(() => {
    $effect(() => {
      const { perRow, perRowAlbums, rowsLinked } = settings;
      const from = first ? null : places();
      first = false;
      lay(perRow, perRowAlbums, rowsLinked);
      if (from?.size) glide(from);
    });
    let was = untrack(() => settings.coverLine);
    $effect(() => {
      if (settings.coverLine === was) return;
      was = settings.coverLine;
      untrack(lined);
    });
    $effect(() => {
      // (a class only while they are over: rules for a class that isn't there are passed over at once)
      root.classList.toggle('nib-names-over', settings.labels === 'hover');
    });
  });
  return () => {
    stop();
    lay(0, 0, false);
    root.classList.remove('nib-names-over');
  };
}
