// The keyboard's place in what opens over or among the covers (twod/drop.ts, twod/pull.ts).

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])';
const seen = (el: HTMLElement) => !el.closest('[inert]') && (typeof el.checkVisibility !== 'function' || el.checkVisibility({ visibilityProperty: true }));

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
