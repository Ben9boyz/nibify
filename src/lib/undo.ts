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
  /** puts it back; throws when it can't be any more */
  back(): unknown;
}

/** how the last one went, for the Report (no names) */
let last = '';
export const undoReport = (): string => last || '(none yet)';

const SHOWN_MS = 7000;
let put = () => {};

/** Songs just put in a playlist. */
export const offerUndo = (spotify: SpotifyAdapter, a: Added): void =>
  offer({ what: 'songs', undone: 'Taken out again', sorry: "Couldn't take it out again", ...a, back: () => spotify.takeBack(a.uri, a.uris, a.from) });

/** Says it, with Undo beside it, in place of the last one. */
export function offer(added: Undoable): void {
  put();
  const what = added.what ?? '?';
  last = `${what}: offered`;
  const box = document.createElement('div');
  box.className = 'nib-undo';
  box.setAttribute('role', 'status');
  const text = box.appendChild(document.createElement('span'));
  text.textContent = added.text;
  const button = box.appendChild(document.createElement('button'));
  button.type = 'button';
  button.textContent = added.undo ?? 'Undo';
  // (over the player, however tall it is)
  const bar = document.querySelector('.Root__now-playing-bar')?.getBoundingClientRect();
  box.style.bottom = `${bar && bar.height && bar.top > innerHeight / 2 ? innerHeight - bar.top + 16 : 96}px`;

  let timer: ReturnType<typeof setTimeout> | undefined;
  // (the next song is on its way already: out of the way of where it's dropped, there again after)
  const aside = () => box.classList.add('is-aside');
  const there = () => box.classList.remove('is-aside');
  const gone = () => {
    clearTimeout(timer);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('dragstart', aside, true);
    for (const over of ['dragend', 'drop']) window.removeEventListener(over, there, true);
    box.remove();
    if (put === gone) put = () => {};
  };
  const wait = (ms = SHOWN_MS) => {
    clearTimeout(timer);
    timer = setTimeout(gone, ms);
  };
  const undo = async () => {
    window.removeEventListener('keydown', onKey, true);
    clearTimeout(timer);
    button.remove();
    try {
      await added.back();
      last = `${what}: undone`;
      text.textContent = added.undone ?? 'Undone';
    } catch (e) {
      last = `${what}: failed, ${String((e as Error)?.message ?? e).slice(0, 120)}`;
      text.textContent = added.sorry ?? "Couldn't undo it";
    }
    if (box.isConnected) wait(3000);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
    // (in a box you type in, it's that box's)
    if ((e.target as Element | null)?.closest?.('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    void undo();
  };
  button.addEventListener('click', () => void undo());
  // (not taken away from under the hand)
  box.addEventListener('pointerenter', () => clearTimeout(timer));
  box.addEventListener('pointerleave', () => wait(button.isConnected ? 3000 : 1500));
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('dragstart', aside, true);
  for (const over of ['dragend', 'drop']) window.addEventListener(over, there, true);
  document.body.appendChild(box);
  put = gone;
  wait();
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
    put();
  };
}
