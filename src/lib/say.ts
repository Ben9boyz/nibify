// A line over the bottom bar when Spotify didn't do what a button asked of it: otherwise it's just a button that
// does nothing. One at a time, gone by itself; what was refused is kept for the report (lib/devreport.ts).

const SHOWN_MS = 4200;
const GONE_MS = 260;
const KEPT = 6;

export const refused: { at: number; what: string; why: string }[] = [];

let line: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function say(text: string): void {
  clearTimeout(timer);
  if (!line?.isConnected) {
    line = document.createElement('div');
    line.className = 'nib-say';
    line.setAttribute('role', 'status');
    document.body.append(line);
  }
  const el = line;
  el.classList.remove('gone');
  // (Undo's box stands in the same place: over it, not on it)
  el.classList.toggle('over', !!document.querySelector('.nib-undo'));
  el.textContent = text;
  timer = setTimeout(() => {
    el.classList.add('gone');
    timer = setTimeout(() => el.remove(), GONE_MS);
  }, SHOWN_MS);
}

/** Does what a button asks; says so when Spotify refuses. `what` ends "Couldn't …". */
export async function tryTo(what: string, asked: Promise<unknown>, then?: () => void): Promise<void> {
  try {
    await asked;
  } catch (e) {
    refused.push({ at: Date.now(), what, why: String((e as Error)?.message ?? e).slice(0, 160) });
    if (refused.length > KEPT) refused.shift();
    say(navigator.onLine === false ? `Couldn't ${what}: you're offline.` : `Couldn't ${what}. Try again in a moment.`);
    return;
  }
  then?.();
}
