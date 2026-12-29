// "2 songs added to Mood · Undo": said at the foot of the window for a moment after songs are put in a playlist, dropped on
// it or by a menu. A cover is small, and the one beside it easily hit. Undo, or ⌘Z / Ctrl+Z while it shows, takes them
// out again (adapter: takeBack, which only ever looks past where the playlist ended before). The 2D view asks by an event
// ('nibify:added'), and says it itself, as Spotify does, when nobody answers. A pin taken off, or that another took the
// place of, comes back the same way ('nibify:undo').
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

interface Words {
  text: string;
  undo?: string;
  undone?: string;
  sorry?: string;
}
export interface Added extends Words {
  /** the playlist, the songs put in it, and how many it had before */
  uri: string;
  uris: string[];
  from: number;
}
export interface Undoable extends Words {
  /** what it's of, for the Report */
  what?: string;
  /** puts it back; throws when it can't be any more. Not there: nothing to undo, only said */
  back?(): unknown;
}

/** how the last one went, for the Report (no names) */
let last = '';
export const undoReport = (): string => last || '(none yet)';

const SHOWN_MS = 7000;
/** how long "Back in the queue" is said before the one before it is offered */
const NEXT_MS = 1100;

/** Songs just put in a playlist. */
export const offerUndo = (spotify: SpotifyAdapter, a: Added): void =>
  offer({ what: 'songs', undone: 'Taken out again', sorry: "Couldn't take it out again", ...a, back: () => spotify.takeBack(a.uri, a.uris, a.from) });

/** what can be undone while the box is there, the last one on top: pressed again, the one before it goes back too */
let stack: Undoable[] = [];
const MOST = 30;
let shown: { box: HTMLElement; show(a: Undoable): void; gone(): void } | null = null;

/** Says it, with Undo beside it, over the last one. */
export function offer(added: Undoable): void {
  if (shown && !shown.box.isConnected) shown.gone();
  if (added.back) stack.push(added);
  if (stack.length > MOST) stack.shift();
  last = `${added.what ?? '?'}: ${added.back ? 'offered' : 'nothing to undo'}`;
  shown ??= open();
  // (put aside for a drag that never said it was over: what was dragged is gone)
  shown.box.classList.remove('is-aside');
  shown.show(added);
}

function open(): NonNullable<typeof shown> {
  document.querySelector('.nib-say')?.remove(); // (the same place, and older news)
  const box = document.createElement('div');
  box.className = 'nib-undo';
  box.setAttribute('role', 'status');
  const text = box.appendChild(document.createElement('span'));
  const button = box.appendChild(document.createElement('button'));
  button.type = 'button';

  let timer: ReturnType<typeof setTimeout> | undefined;
  let next: ReturnType<typeof setTimeout> | undefined;
  const wait = (ms: number) => {
    clearTimeout(timer);
    // (not taken away from under the hand)
    if (!box.matches(':hover')) timer = setTimeout(gone, ms);
  };
  const show = (a: Undoable) => {
    clearTimeout(next);
    text.textContent = a.text;
    button.textContent = a.undo ?? 'Undo';
    button.hidden = !a.back;
    // (over the player, however tall it is)
    const bar = document.querySelector('.Root__now-playing-bar')?.getBoundingClientRect();
    box.style.bottom = `${bar && bar.height && bar.top > innerHeight / 2 ? innerHeight - bar.top + 16 : 96}px`;
    wait(SHOWN_MS);
  };

  // (pressed again while one is on its way back: after it, one by one)
  let asked = 0;
  let busy = false;
  const undo = async () => {
    asked++;
    if (busy) return;
    busy = true;
    for (; asked && stack.length; asked--) {
      const a = stack.pop()!;
      const what = a.what ?? '?';
      const before = stack.length;
      clearTimeout(timer);
      clearTimeout(next);
      button.hidden = true;
      try {
        await a.back!();
        last = `${what}: undone`;
        text.textContent = a.undone ?? 'Undone';
      } catch (e) {
        last = `${what}: failed, ${String((e as Error)?.message ?? e).slice(0, 120)}`;
        text.textContent = a.sorry ?? "Couldn't undo it";
        // (the ones before it were from before it: no longer to be trusted)
        stack = stack.slice(before);
      }
      button.hidden = true;
    }
    asked = 0;
    busy = false;
    if (!box.isConnected) return;
    if (stack.length) next = setTimeout(() => stack.length && show(stack.at(-1)!), NEXT_MS);
    else wait(3000);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || !(stack.length || busy)) return;
    // (in a box you type in, it's that box's)
    if ((e.target as Element | null)?.closest?.('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    void undo();
  };
  // (the next song is on its way already: out of the way of where it's dropped, there again after)
  const aside = () => box.classList.add('is-aside');
  const there = () => box.classList.remove('is-aside');
  function gone() {
    clearTimeout(timer);
    clearTimeout(next);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('dragstart', aside, true);
    for (const over of ['dragend', 'drop']) window.removeEventListener(over, there, true);
    box.remove();
    stack = [];
    shown = null;
  }
  button.addEventListener('click', () => void undo());
  box.addEventListener('pointerenter', () => clearTimeout(timer));
  box.addEventListener('pointerleave', () => {
    clearTimeout(timer);
    if (!busy) timer = setTimeout(gone, stack.length ? 3000 : 1500);
  });
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('dragstart', aside, true);
  for (const over of ['dragend', 'drop']) window.addEventListener(over, there, true);
  document.body.appendChild(box);
  return { box, show, gone };
}

/** Hears the 2D view. */
export function startUndo(spotify: SpotifyAdapter): Unsubscribe {
  const on = (e: Event) => {
    e.preventDefault();
    offerUndo(spotify, (e as CustomEvent<Added>).detail);
  };
  const undo = (e: Event) => {
    e.preventDefault();
    offer((e as CustomEvent<Undoable>).detail);
  };
  window.addEventListener('nibify:added', on);
  window.addEventListener('nibify:undo', undo);
  return () => {
    window.removeEventListener('nibify:undo', undo);
    window.removeEventListener('nibify:added', on);
    shown?.gone();
  };
}
