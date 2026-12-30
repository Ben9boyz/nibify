// The themes of your own, changed (Settings → Colours; what one is made of: design.ts). Whatever is changed goes into the one that's
// on at once, so there's nothing to save; and can be taken back, step by step, for as long as Spotify runs.
import { cleanOwn, freshDesign, fromCode, madeAs, nameOf, newId, thrown, toCode, type Design, type Dial, type From, type OwnParts, type PaintedPart, type Part } from './design';
import { nextName, ownParts, partsOf, save, settings, type Look } from './settings.svelte';

/** as they were before each change, the last at the end */
let past = $state.raw<{ id: string | null; parts: OwnParts }[]>([]);
let last = { what: '', at: 0 };
/** a slider dragged is one step back, not one for each number it passed */
const ONE_MS = 900;
const KEPT = 60;
export const canUndo = (): boolean => past.at(-1)?.id === settings.ownNow && past.length > 0;

/** A change to the theme that's on, which can be taken back. `what` it is of: the same again at once is the same change. */
export function change(what: string, how: () => void): void {
  const now = Date.now();
  if (last.what !== what || now - last.at > ONE_MS) past = [...past.filter((p) => p.id === settings.ownNow).slice(1 - KEPT), { id: settings.ownNow, parts: ownParts() }];
  last = { what, at: now };
  how();
  save();
}
export function undo(): void {
  const was = past.at(-1);
  if (!was || was.id !== settings.ownNow) return;
  past = past.slice(0, -1);
  last = { what: '', at: 0 };
  Object.assign(settings, was.parts);
  save();
}

export const setDesign = (to: Partial<Design>): void => change(Object.keys(to).join(), () => Object.assign(settings.design, to));
export const setPart = (part: Part, from: From): void => change(`part ${part}`, () => (settings.design.parts[part] = from));
export const setDial = (dial: Dial, n: number | null): void => change(`dial ${dial}`, () => (settings.design.dials[dial] = n));
export const setPaint = (part: PaintedPart, colour: string | null): void => change(`paint ${part}`, () => (settings.design.paints[part] = colour));
/** All of it from another look, or thrown together. */
export const startFrom = (look: Look): void => change('all', () => Object.assign(settings, madeAs(look)));
export const surprise = (): void => change('all', () => Object.assign(settings, thrown()));
/** the numbers as their parts have them again */
export const plainDials = (): void => change('all dials', () => Object.assign(settings.design, { dials: freshDesign().dials, paints: freshDesign().paints, texture: null, grey: null, font: '', capitals: false }));

/** Another theme of your own, on at once: made as the look that's on is. */
export function newOwn(parts: OwnParts = settings.look === 'custom' ? ownParts() : madeAs(settings.look), name = nextName()): void {
  const id = newId();
  settings.own.push({ id, name, ...$state.snapshot(parts) as OwnParts });
  useOwn(id);
}
export function useOwn(id: string): void {
  if (!settings.own.some((o) => o.id === id)) return;
  Object.assign(settings, partsOf(id), { look: 'custom', ownNow: id });
  save();
}
export function renameOwn(name: string): void {
  const own = settings.own.find((o) => o.id === settings.ownNow);
  if (own) own.name = nameOf(name);
  save();
}
/** Gone; the one before it is on, or nibify's own look when it was the last. What's returned puts it back. */
export function dropOwn(): () => void {
  const at = settings.own.findIndex((o) => o.id === settings.ownNow);
  const [was] = $state.snapshot(settings.own.splice(at, 1));
  const next = settings.own[Math.max(0, at - 1)];
  settings.ownNow = null;
  if (next) useOwn(next.id);
  else {
    Object.assign(settings, madeAs('album'), { look: 'album' });
    save();
  }
  return () => {
    const back = cleanOwn(was);
    if (!back) return;
    settings.own.splice(at, 0, back);
    useOwn(back.id);
  };
}
export const codeNow = (): string => toCode($state.snapshot(settings.own.find((o) => o.id === settings.ownNow)!));
/** A theme that was copied; false: that's no theme. */
export function pasteOwn(text: string): boolean {
  const own = fromCode(text);
  if (!own) return false;
  const { id: _, name, ...parts } = own;
  newOwn(parts, nextName(name));
  return true;
}
