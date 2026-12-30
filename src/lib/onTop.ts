// What lies over everything else and has the keys to itself: Esc closes it and nothing under it, and Ctrl+F stays out.
// Only what can be seen counts: a window Spotify leaves in the page, hidden, kept both keys from an open album (its "Welcome to Studio", in the owner's
// Report).
import { findLate } from './findKey';

const OVER =
  '[aria-modal="true"], dialog[open], .GenericModal, [role="menu"], #nibify-settings-panel, #nibify-full:not(.nib-leaving, .nib-closing), [role="dialog"][aria-label="Takanaka"]';

/** (a page that isn't drawn at all, as in the tests, has no sizes to go by) */
const drawn = () => document.documentElement.getClientRects().length > 0;
export const seen = (el: Element): boolean =>
  !el.closest('[aria-hidden="true"], [inert]') &&
  el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false &&
  (!drawn() || [el, ...el.querySelectorAll('*')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; }));

/** the first of these that can be seen */
export const shows = (what: string): Element | null => [...document.querySelectorAll(what)].find(seen) ?? null;
export const onTop = (): Element | null => shows(OVER);

// ── for the Report: the last Esc and Ctrl+F, and what became of them ──
const last: { esc?: string; find?: string } = {};
const said = (el: Element | null) => (el ? el.id || el.getAttribute('data-testid') || el.getAttribute('role') || el.tagName.toLowerCase() : '');
export function heardKey(key: 'esc' | 'find', what: string): void {
  const over = onTop();
  last[key] = what + (over ? ` (over it: ${said(over)})` : '');
}
export const keysReport = (): string => `Esc: ${last.esc ?? 'not heard'}; Ctrl+F: ${last.find ?? 'not heard'}${findLate()}`;
