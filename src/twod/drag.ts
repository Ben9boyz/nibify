// The 2D view's covers can be picked up: an album or a playlist dragged onto the places at the top is pinned there (as
// its right-click does; vendor accueil's PinnedHeroes takes the drop), and onto Spotify's own queue, playlists and
// folders it does what Spotify does with one. The drag is filled as Spotify fills its own (the adapter's
// dragLibraryItem). So can the rows of Stats and of your tops, songs and artists too. A card is made draggable as it's pressed, so nothing is done to the many that aren't.
import type { SpotifyAdapter } from '../spotify/adapter';

const CARD = ':is(.acc-card, .acc-tile)[data-uri], .acc-srow[data-drags]';

export function startDrags(spotify: SpotifyAdapter): () => void {
  const cardOf = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>(CARD) ?? null;
  const press = (e: PointerEvent) => {
    const card = cardOf(e);
    if (card && e.button === 0) card.draggable = true;
  };
  const start = (e: DragEvent) => {
    const card = cardOf(e);
    if (!card || card !== e.target || !e.dataTransfer) return;
    const name = card.querySelector('.acc-name, .acc-tile-name, .acc-srow-title')?.textContent?.trim() || card.title;
    spotify.dragLibraryItem(e, (card.dataset.uri ?? card.dataset.drags)!, name);
    // (its cover under the pointer, not the whole card)
    const cover = card.querySelector('img');
    const r = cover?.getBoundingClientRect();
    if (cover && r?.width) e.dataTransfer.setDragImage?.(cover, e.clientX - r.left, e.clientY - r.top);
  };
  document.addEventListener('pointerdown', press, true);
  document.addEventListener('dragstart', start);
  return () => {
    document.removeEventListener('pointerdown', press, true);
    document.removeEventListener('dragstart', start);
  };
}
