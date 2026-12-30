// Settings → Album opens → Nibify's sleeve (the first Pulled out, kept as a choice): the album's cover lifts out of its slot in the 2D view, turns over as
// it grows, and its back (the songs, parts/RecordStack.svelte as a sleeve) fills the 2D section. Closing plays it
// backwards: it turns back, shrinks and slides into its slot, like a record put back on the shelf. Its slot stands
// empty while it's out. It is in its own cover's colours (lib/room.svelte.ts warmPage), not the playing record's. The 2D
// view dims behind it, and a click there puts it back.
// It's laid out once, at its full size, and only ever moved, scaled and turned, which the graphics card does by itself:
// its songs aren't laid out again on every frame, and it stays smooth while Spotify is busy. The cover on its front is a
// square in the middle of it; at the half turn, edge on, the one gives way to the other unseen.
import { mount, unmount } from 'svelte';
import RecordStack, { type Trail } from '../parts/RecordStack.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';
import { dressIn } from '../lib/room.svelte';
import { readRecord } from '../lib/records';
import { settings } from '../lib/settings.svelte';
import { keepInside, stepInto } from '../lib/focus';

interface Shown {
  name: string;
  coverUrl: string | null;
}

const MS = 760;
/** going home is quicker than coming out */
const HOME_MS = 560;
const INSET = 12;
/** the whole view, near enough; on a very large screen no wider or taller than this, in the middle of it: past it a song's
 *  name and its length lie too far apart */
const WIDEST = 1960;
const TALLEST = 1280;
/** each phase eases on its own: out of the slot gently, then the turn */
const LIFT = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
const TURN = 'cubic-bezier(0.5, 0, 0.2, 1)';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** the covers beside the open record: is there one that way, open it (`button`: pressed on its button, which keeps the
 *  focus), read it ahead */
export interface Flip {
  can(way: -1 | 1): boolean;
  go(way: -1 | 1, button?: boolean): void;
  ahead(way: -1 | 1): void;
}

export interface Pulled {
  /** the record that's out, and its card: another once you've flipped on */
  readonly uri: string;
  readonly card: HTMLElement;
  /** Another card's record in its place, coming in from that side; false while it's still on its way out or home. */
  swap(card: HTMLElement, shown: Shown, way: -1 | 1, linked?: { uri: string }, trail?: Trail, start?: number): boolean;
  /** One step back inside it, from an artist's discography; false when it's at the record itself. */
  back(): boolean;
  /** The step last gone back from, there again; false when there's none. */
  forward(): boolean;
  canForward(): boolean;
  /** What's laid over the record now. */
  laid(): Trail;
  /** What the arrow keys flip through in it now, if anything. */
  flipping(): Flip | undefined;
  /** Opens an artist's discography in it. */
  artist(uri: string): void;
  /** Puts it back; resolves once it's in its slot. `leaving`: a page opened from it, so it just goes. */
  close(leaving?: boolean): Promise<void>;
}

const px = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** where it ends: Spotify's main view (the 2D section), a little inside it */
function target(): Box {
  const main = document.querySelector<HTMLElement>('.Root__main-view');
  const r = main?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const width = Math.min(r.width - 2 * INSET, WIDEST);
  const height = Math.min(r.height - 2 * INSET, TALLEST);
  return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
}

/** where it starts: the card's cover */
function slot(card: HTMLElement): Box {
  const r = (card.querySelector<HTMLElement>('.acc-cover, .acc-tile-img') ?? card).getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/** Settings → Sleeve flies out, off: it comes and goes where it lies */
const FADE = [{ opacity: 0 }, { opacity: 1 }];
const FADE_MS = 160;
/** from a name: up into place */
const RISE = [{ opacity: 0, transform: 'translateY(26px) scale(0.985)' }, { opacity: 1, transform: 'none' }];

const PRESSES = ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'dragstart', 'keydown'];
const stopped = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

/** the side of the cover on its front */
const sideOf = (to: Box) => Math.min(to.width, to.height);

/** the flight, for something lying at `to`: from over its slot, a lift (a little bigger, a fifth of the way there),
 *  then the turn while growing into place */
export function frames(from: Box, to: Box): Keyframe[] {
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const small = from.width / sideOf(to);
  const at = (x: number, y: number, turn: number, scale: number) => `translate(${x}px, ${y}px) perspective(1800px) rotateY(${turn}deg) scale(${scale})`;
  return [
    { transform: at(dx, dy, 0, small), offset: 0, easing: LIFT },
    { transform: at(dx * 0.8, dy * 0.8, 0, small * 1.25), offset: 0.3, easing: TURN },
    { transform: at(0, 0, 180, 1), offset: 1 },
  ];
}

export function pullOut(opts: { spotify: SpotifyAdapter; card: HTMLElement; uri: string; shown: Shown; start?: number; flip?: Flip; linked?: boolean; trail?: Trail; onsteps?: () => void; onclose: (leaving?: boolean) => void }): Pulled {
  const { spotify, start, flip, onclose } = opts;
  let { card, uri } = opts;
  // (`linked`: from a link somewhere in Spotify, not a cover in the 2D view. The picture beside it turns over; from a name
  // alone there's nothing to: it comes up in its place)
  // (as it's set when it opens: it goes the way it came)
  const still = !settings.sleeveFlies;
  let bare = !!opts.linked && !card.matches('img');
  // (its slot is empty only if it flew out of it)
  const coverOf = (c: HTMLElement) => (still ? null : c.querySelector<HTMLElement>('.acc-cover, .acc-tile-img'));
  let cover = coverOf(card);

  const box = document.createElement('div');
  box.className = 'nib-pull';
  box.setAttribute('role', 'dialog');
  const front = document.createElement('div');
  front.className = 'nib-pull-front';
  box.append(front);
  const dim = document.createElement('div');
  dim.className = 'nib-pull-dim';
  dim.addEventListener('click', () => onclose());
  document.body.append(dim, box);
  /** a record on its back, in its own cover's colours, not the playing record's (dark ink on a light one) */
  const putIn = (shown: Shown, start = 0, trail?: Trail) => {
    box.setAttribute('aria-label', shown.name || 'Album');
    front.style.backgroundImage = shown.coverUrl ? `url("${shown.coverUrl}")` : '';
    const back = document.createElement('div');
    back.className = 'nib-pull-back';
    box.append(back);
    if (shown.coverUrl) dressIn(back, uri, shown.coverUrl);
    else {
      const of = uri;
      readRecord(spotify, of).then((r) => r.coverUrl && back.isConnected && dressIn(back, of, r.coverUrl), () => {});
    }
    const app = mount(RecordStack, { target: back, props: { spotify, uri, shown, variant: 'sleeve', start, flip, trail, onsteps: opts.onsteps, onclose } });
    return { back, app, off: () => (void unmount(app), back.remove()) };
  };
  let record = putIn(opts.shown, start, opts.trail);
  /** those flipped away from, still on their way off */
  const going = new Set<{ off(): void }>();

  // (the covers behind it can't be seen: the keyboard goes with the record)
  const letTab = keepInside(box);
  stepInto(box);

  const from = slot(card);
  let to = target();
  if (cover) cover.style.visibility = 'hidden';
  const lay = () => {
    Object.assign(box.style, px(to));
    front.style.width = front.style.height = `${sideOf(to)}px`;
    const view = document.querySelector('.Root__main-view')?.getBoundingClientRect();
    if (view) Object.assign(dim.style, px(view));
  };
  lay();

  // flat once it's out: no 3D on the text while it's read
  const settle = () => box.classList.add('out');
  if (reduced()) settle();
  else if (still) {
    settle();
    for (const it of [dim, box]) it.animate(FADE, { duration: FADE_MS, easing: 'ease-out' });
  } else if (bare) {
    settle();
    dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    box.animate(RISE, { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  } else {
    dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS * 0.6 });
    void box.animate(frames(from, to), { duration: MS }).finished.then(settle, settle);
  }

  // (the window changes size, or the view alone, as Spotify's right panel or the library opens: it keeps filling it)
  const resized = () => {
    const now = target();
    if ((Object.keys(now) as (keyof Box)[]).every((k) => now[k] === to[k])) return;
    to = now;
    lay();
  };
  window.addEventListener('resize', resized);
  const view = document.querySelector('.Root__main-view');
  const sized = view && typeof ResizeObserver === 'function' ? new ResizeObserver(resized) : null;
  if (view) sized?.observe(view);

  // Something dragged out of it (a song, the record): it steps aside so the playlists and pins behind can be reached,
  // and comes back once it's let go. (After the drag has begun: the browser gives one up whose page changes under it.)
  let aside: ReturnType<typeof setTimeout> | undefined;
  const step = (on: boolean) => {
    box.classList.toggle('aside', on);
    dim.classList.toggle('aside', on);
  };
  /** (over the list a song can be moved in, it's that: the sleeve stays till it's taken away from there) */
  const gone = (e: DragEvent) => {
    if ((e.target as Element | null)?.closest?.('.nib-pull [data-moves]')) return;
    window.removeEventListener('dragover', gone, true);
    step(true);
  };
  const letGo = () => {
    clearTimeout(aside);
    window.removeEventListener('dragover', gone, true);
    window.removeEventListener('dragend', letGo, true);
    step(false);
  };
  box.addEventListener('dragstart', (e) => {
    clearTimeout(aside);
    if ((e.target as Element | null)?.closest?.('[data-moves]')) window.addEventListener('dragover', gone, true);
    else aside = setTimeout(() => step(true), 60);
    window.addEventListener('dragend', letGo, true);
  });

  let closing: Promise<void> | null = null;
  return {
    get uri() {
      return uri;
    },
    get card() {
      return card;
    },
    back: () => record.app.back(),
    forward: () => record.app.forward(),
    canForward: () => record.app.canForward(),
    laid: () => record.app.laid(),
    flipping: () => record.app.flipping(),
    artist: (uri) => record.app.artist(uri),
    swap(next, shown, way, linked, trail, start) {
      if (closing || !box.classList.contains('out')) return false;
      // (it goes home to the new one's slot, so that's the empty one now, and in sight)
      if (cover) cover.style.visibility = '';
      card = next;
      uri = linked?.uri ?? next.dataset.uri!;
      bare = !!linked && !next.matches('img');
      cover = coverOf(card);
      if (cover) cover.style.visibility = 'hidden';
      if (!linked) card.scrollIntoView?.({ block: 'nearest' });
      const was = record;
      record = putIn(shown, start, trail);
      record.back.classList.add('flipped');
      if (reduced()) return was.off(), true;
      was.back.classList.add('leaving');
      going.add(was);
      const gone = () => going.delete(was) && was.off();
      // (the new one solid almost at once, over the old: two half seen through each other can't be read)
      was.back.animate([{ opacity: 1 }, { opacity: 0, translate: `${way * -28}px` }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.then(gone, gone);
      record.back.animate([{ opacity: 0, translate: `${way * 44}px` }, { opacity: 1, offset: 0.25 }, { opacity: 1, translate: '0px' }], { duration: 340, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      return true;
    },
    close(leaving = false) {
      if (closing) return closing;
      letGo();
      letTab();
      window.removeEventListener('resize', resized);
      sized?.disconnect();
      // (nothing in it can be pressed on its way home. Stopped at its edge, not `inert`: that's handed down to every song
      // in it, all styled again before it could move)
      for (const press of PRESSES) box.addEventListener(press, stopped, true);
      if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      const done = () => {
        for (const r of [record, ...going]) r.off();
        going.clear();
        box.remove();
        dim.remove();
        if (cover) cover.style.visibility = '';
      };
      if (reduced() || !card.isConnected) return (closing = Promise.resolve(done()));
      if (leaving || bare || still) {
        // the page it opened is coming up under it: it lets go
        const gone = [{ opacity: 1 }, { opacity: 0 }];
        dim.animate(gone, { duration: 180, fill: 'forwards' });
        return (closing = box.animate(gone, { duration: 180, fill: 'forwards' }).finished.then(done, done));
      }
      box.classList.remove('out');
      dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: HOME_MS, fill: 'forwards' });
      // back the way it came, to where its slot is now: turned back first, then settling into the slot
      const [slotted, lifted, open] = frames(slot(card), to) as [Keyframe, Keyframe, Keyframe];
      closing = box
        .animate([{ ...open, offset: 0, easing: TURN }, { ...lifted, offset: 0.7, easing: LIFT }, { transform: slotted.transform!, offset: 1 }], { duration: HOME_MS, fill: 'forwards' })
        .finished.then(done, done);
      return closing;
    },
  };
}
