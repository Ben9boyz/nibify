// #9: the iTunes drop-down in the 2D view. A click on an album card (compact's, marked with data-uri, #8) opens the
// album's songs under that card's grid row instead of the album page; one at a time; × or Esc closes it.
// It's placed by CSS grid itself: the drop-down is the grid's last child, given the row under the card's
// (`grid-row`) and every column, so the rows after it flow down around it. The row is worked out from the grid's
// live column count, again whenever the window or the grid changes size.
import { mount, unmount } from 'svelte';
import AlbumDrop from '../parts/AlbumDrop.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';

/** The grid row (1-based) the drop-down takes: the one under the row card `index` (from 0) is on. */
export const dropRow = (index: number, columns: number): number => Math.floor(index / Math.max(1, columns)) + 2;

/** How many columns the grid has, as the browser lays it out (or as written, `repeat()` included). */
export function columnsOf(grid: HTMLElement): number {
  const tracks = getComputedStyle(grid).gridTemplateColumns || grid.style.gridTemplateColumns;
  let count = 0;
  let depth = 0;
  let word = '';
  const end = () => {
    if (word && depth === 0) count += 1;
    word = '';
  };
  for (let i = 0; i < tracks.length; i++) {
    const ch = tracks[i]!;
    const repeat = /^repeat\(\s*(\d+)\s*,/.exec(tracks.slice(i));
    if (depth === 0 && repeat) {
      // repeat(n, a b): n times the tracks inside
      let d = 0;
      let j = i + 'repeat'.length;
      for (; j < tracks.length; j++) {
        if (tracks[j] === '(') d++;
        else if (tracks[j] === ')' && --d === 0) break;
      }
      const inner = tracks.slice(tracks.indexOf(',', i) + 1, j);
      const probe = document.createElement('div');
      probe.style.gridTemplateColumns = inner;
      count += Number(repeat[1]) * Math.max(1, columnsOf(probe));
      i = j;
      word = '';
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) end();
    else word += ch;
  }
  end();
  return Math.max(1, count);
}

interface Open {
  uri: string;
  card: HTMLElement;
  grid: HTMLElement;
  host: HTMLElement;
  app: ReturnType<typeof mount>;
  sized: ResizeObserver | null;
  moved: MutationObserver;
}

const ALBUM_CARD = '.acc-card[data-uri^="spotify:album:"]';

export function startDrops(spotify: SpotifyAdapter): () => void {
  let open: Open | null = null;

  const place = () => {
    if (!open) return;
    const { card, grid, host } = open;
    if (!card.isConnected || card.parentElement !== grid) return close(false);
    const cards = [...grid.children].filter((c) => c !== host);
    const index = cards.indexOf(card);
    const columns = columnsOf(grid);
    host.style.gridRow = String(dropRow(index, columns));
    host.style.gridColumn = '1 / -1';
    // (the notch points up at the card's column)
    host.style.setProperty('--nib-notch', `${(((index % columns) + 0.5) / columns) * 100}%`);
  };

  function close(focus = true): void {
    if (!open) return;
    const { app, host, card, sized, moved } = open;
    open = null;
    sized?.disconnect();
    moved.disconnect();
    void unmount(app);
    host.remove();
    card.removeAttribute('aria-expanded');
    if (focus && card.isConnected) card.focus();
  }

  function toggle(card: HTMLElement): void {
    const uri = card.dataset.uri!;
    const same = open?.uri === uri;
    close(false);
    if (same) return card.focus();
    const grid = card.parentElement;
    if (!grid) return;
    const host = document.createElement('div');
    host.className = 'nib-drop';
    grid.appendChild(host);
    const app = mount(AlbumDrop, { target: host, props: { spotify, uri, onclose: () => close() } });
    const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    sized?.observe(grid);
    // (React may redraw the grid: a card that's gone takes its drop-down with it)
    const moved = new MutationObserver(place);
    moved.observe(grid, { childList: true });
    open = { uri, card, grid, host, app, sized, moved };
    card.setAttribute('aria-expanded', 'true');
    place();
  }

  const cardOf = (e: Event): HTMLElement | null => {
    const target = e.target as Element | null;
    const card = target?.closest?.<HTMLElement>(ALBUM_CARD);
    if (!card) return null;
    // ▶ and the card's other buttons keep their own job
    if (target !== card && target?.closest('button, a') && card.contains(target.closest('button, a'))) return null;
    return card;
  };

  const onClick = (e: MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const card = cardOf(e);
    if (!card) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(card);
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open && !e.defaultPrevented) {
      e.preventDefault();
      close();
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = cardOf(e);
    if (!card || e.target !== card) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(card);
  };

  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('keydown', onEsc);
  window.addEventListener('resize', place);
  return () => {
    close(false);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keydown', onEsc);
    window.removeEventListener('resize', place);
  };
}
