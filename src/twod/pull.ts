// Tune the room → Album opens → Nibify's sleeve (the first Pulled out, kept as a choice): the album's cover lifts out of its slot in the 2D view, turns over as
// it grows, and its back (the songs, parts/AlbumDrop.svelte as a sleeve) fills the 2D section. Closing plays it
// backwards: it turns back, shrinks and slides into its slot, like a record put back on the shelf. Its slot stands
// empty while it's out. It is in its own cover's colours (lib/room.svelte.ts ownRoom), not the playing record's.
import { mount, unmount } from 'svelte';
import AlbumDrop from '../parts/AlbumDrop.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';
import { ownRoom, paintOwn } from '../lib/room.svelte';

const MS = 800;
const INSET = 12;
/** each phase eases on its own: out of the slot gently, then the turn */
const LIFT = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
const TURN = 'cubic-bezier(0.5, 0, 0.2, 1)';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Pulled {
  readonly uri: string;
  readonly card: HTMLElement;
  /** Puts it back; resolves once it's in its slot. */
  close(): Promise<void>;
}

const px = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** where it ends: Spotify's main view (the 2D section), a little inside it */
function target(): Box {
  const main = document.querySelector<HTMLElement>('.Root__main-view');
  const r = main?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
  return { left: r.left + INSET, top: r.top + INSET, width: r.width - 2 * INSET, height: r.height - 2 * INSET };
}

/** where it starts: the card's cover */
function slot(card: HTMLElement): Box {
  const r = (card.querySelector<HTMLElement>('.acc-cover, .acc-tile-img') ?? card).getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/** the flight: lift (a little bigger, towards the middle), then turn over while growing to fill the view */
function frames(from: Box, to: Box): Keyframe[] {
  const lift: Box = {
    width: from.width * 1.25,
    height: from.height * 1.25,
    left: from.left + (to.left + to.width / 2 - (from.left + from.width / 2)) * 0.2 - from.width * 0.125,
    top: from.top + (to.top + to.height / 2 - (from.top + from.height / 2)) * 0.2 - from.height * 0.125,
  };
  return [
    { ...px(from), transform: 'perspective(1800px) rotateY(0deg)', boxShadow: '0 4px 12px -4px rgba(0, 0, 0, 0.4)', easing: LIFT },
    { ...px(lift), transform: 'perspective(1800px) rotateY(0deg) translateZ(60px)', boxShadow: '0 30px 60px -20px rgba(0, 0, 0, 0.6)', offset: 0.3, easing: TURN },
    { ...px(to), transform: 'perspective(1800px) rotateY(180deg)', boxShadow: '0 30px 60px -30px rgba(0, 0, 0, 0.5)' },
  ];
}

export function pullOut(opts: { spotify: SpotifyAdapter; card: HTMLElement; uri: string; shown: { name: string; coverUrl: string | null }; onclose: () => void }): Pulled {
  const { spotify, card, uri, shown, onclose } = opts;
  const cover = card.querySelector<HTMLElement>('.acc-cover, .acc-tile-img');

  const box = document.createElement('div');
  box.className = 'nib-pull';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', shown.name || 'Album');
  const front = document.createElement('div');
  front.className = 'nib-pull-front';
  if (shown.coverUrl) front.style.backgroundImage = `url("${shown.coverUrl}")`;
  const back = document.createElement('div');
  back.className = 'nib-pull-back';
  box.append(front, back);
  document.body.appendChild(box);
  const app = mount(AlbumDrop, { target: back, props: { spotify, uri, shown, variant: 'sleeve', onclose } });
  // its own cover's colours, not the playing record's (dark ink on a light one)
  if (shown.coverUrl) void ownRoom(shown.coverUrl).then((room) => box.isConnected && paintOwn(box, room));

  const from = slot(card);
  let to = target();
  if (cover) cover.style.visibility = 'hidden';
  Object.assign(box.style, px(to));

  // flat once it's out: no 3D on the text while it's read
  const settle = () => box.classList.add('out');
  if (reduced()) settle();
  else void box.animate(frames(from, to), { duration: MS }).finished.then(settle, settle);

  // (the window changes size: it keeps filling the view)
  const resized = () => {
    to = target();
    Object.assign(box.style, px(to));
  };
  window.addEventListener('resize', resized);

  let closing: Promise<void> | null = null;
  return {
    uri,
    card,
    close() {
      if (closing) return closing;
      window.removeEventListener('resize', resized);
      box.classList.remove('out');
      const done = () => {
        void unmount(app);
        box.remove();
        if (cover) cover.style.visibility = '';
      };
      // back the way it came, to where its slot is now
      const home = slot(card);
      closing = reduced() || !card.isConnected
        ? Promise.resolve(done())
        : // (backwards: turn back first, then settle into the slot)
          box.animate(
            frames(home, to)
              .reverse()
              .map((f, i) => ({ ...f, offset: [0, 0.7, 1][i], easing: i === 0 ? TURN : LIFT })),
            { duration: MS, fill: 'forwards' },
          ).finished.then(done, done);
      return closing;
    },
  };
}
