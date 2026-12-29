// The keyboard's place in what opens over or among the covers (twod/drop.ts, twod/pull.ts), and in Settings.

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';
// (tabIndex: a tab not picked is a button, but Tab passes it by)
// (.sheet.under: a record with another laid over it, parts/RecordStack.svelte, out of reach before it's out of sight)
const seen = (el: HTMLElement) => el.tabIndex >= 0 && !el.closest('[inert], .sheet.under') && (typeof el.checkVisibility !== 'function' || el.checkVisibility({ visibilityProperty: true }));

/** Whether it's a box you type in, which keeps its own keys. A slider or a switch is an input too, but nothing is typed
 *  there: the volume touched last, ⌘Z and Esc went nowhere. */
export const typedIn = (t: EventTarget | null): boolean =>
  t instanceof Element && !!t.closest('input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"], [type="color"]), textarea, [contenteditable="true"]');

/** Once the next frame is drawn: whatever asks where things lie, or moves the focus, then has nothing to lay out first
 *  (in a record of thousands of parts that's done twice otherwise). What it returns calls it off. */
export function onceDrawn(run: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => (timer = setTimeout(run)));
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

/** Puts the focus on the panel itself, so the next Tab is its first button (and an Enter held down presses none). */
export function stepInto(panel: HTMLElement): void {
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
}

/** Keeps Tab going round inside `panel` for as long as it covers the page. What it returns lets go. */
export function keepInside(panel: HTMLElement): () => void {
  const onkeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || e.defaultPrevented || panel.inert) return;
    const on = document.activeElement;
    // (what had it went away, a sheet laid over it, say: back in. A menu or a dialog of Spotify's own keeps it.)
    const lost = !on || on === document.body;
    if (!lost && !panel.contains(on)) return;
    const stops = [...panel.querySelectorAll<HTMLElement>(STOPS)];
    const first = stops.find(seen);
    const last = stops.findLast(seen);
    const to = e.shiftKey ? (lost || on === panel || on === first ? last : null) : lost || on === last ? first : null;
    if (!to) return;
    e.preventDefault();
    to.focus();
  };
  // (first: a song's own buttons keep their keys to themselves)
  document.addEventListener('keydown', onkeydown, true);
  return () => document.removeEventListener('keydown', onkeydown, true);
}
