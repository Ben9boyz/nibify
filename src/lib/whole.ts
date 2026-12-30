// Nibify's full screen in Spotify's own (the owner's ask): Spotify's whole screen is on for as long as the turntable is, and
// the turntable lies in it, over all else. A song's video is then shown in that same view, behind: there and back opens and closes nothing.
// Spotify may give the whole screen to one part of its window, and whatever isn't in that part can't be seen, nor pressed even
// where it is lifted over it: so nibify's own moves in there, and so does what comes over it meanwhile (a menu, a line of text).
import { asSpotifys, stir } from './film';

const BUTTON = '.Root__now-playing-bar button[data-testid="fullscreen-mode-button"]';
const OUT = /(exit|leave|close|avslutt|lukk).*(full ?-?screen|fullskjerm)/i;
/** (1.5 s in the owner's Report, Spotify standing still for most of it) */
const COMES_MS = 6000;
/** closed before it came, it's waited for so long, and left later if it comes after all */
const LEFT_MS = 1500;
/** for the Report: how the last closing went (lib/fullscreen.ts) */
let closed = '';
export const wholeClosed = (how: string): void => void (closed = how);

let on = false;
/** it's being turned off: opened again meanwhile, it's asked for once that's over */
let ending: Promise<void> | null = null;
/** Spotify's whole screen is on, for nibify's */
export const wholeOn = (): boolean => on;
/** for the Report */
let last = '(not yet)';
export const closingReport = (): string => closed;
export const screenReport = (): string => last + closed;

/** is the window as large as the screen: Spotify may ask that of the computer itself, with no part of the page given it */
const fillsScreen = () => innerWidth >= screen.width && innerHeight >= screen.height;
const nameOf = (el: Element) => [el.tagName.toLowerCase(), el.id && '#…', ...[...el.classList].filter((c) => /^(Root|main|npv|nib)/.test(c)).slice(0, 2)].filter(Boolean).join('.');

/** (as it is, where the browser can: put in anew, what moves in it begins over) */
function move(el: HTMLElement, into: Element): void {
  const to = into as Element & { moveBefore?(el: Node, before: Node | null): void };
  try {
    if (to.moveBefore && el.isConnected) return to.moveBefore(el, null);
  } catch {
    // (it can't be, from there)
  }
  into.append(el);
}
/** one that Spotify's own React put in the page itself, and takes out from where it put it */
const isReacts = (el: Element) => Object.keys(el).some((k) => k.startsWith('__react'));

/** Turns it on, and has `host` in it. What it returns turns it off again, and is done once Spotify's view of it is gone too
 *  (null: there's no button for it). `lost`: you turned it off yourself; `there`: it's on; `not`: it didn't come. */
export function startWhole(host: HTMLElement, { lost, there, not }: { lost: () => void; there: () => void; not: () => void }): (() => Promise<void>) | null {
  const button = document.querySelector<HTMLButtonElement>(BUTTON);
  if (!document.fullscreenElement && (!button || button.disabled)) {
    last = 'Spotify’s button for it isn’t there';
    return null;
  }
  const began = performance.now();
  let filled = true;
  let pressed = false;
  let gaveUp = false;
  let ended = false;
  let tooLate = false;
  let theirs: Element | null = null;
  /** the view Spotify gave it lies over the window for a moment yet, once it isn't the whole screen any more */
  const lingers = (): boolean => {
    if (!theirs?.isConnected || theirs.contains(document.querySelector('.Root__main-view'))) return false;
    const r = theirs.getBoundingClientRect();
    return r.width >= innerWidth * 0.8 && r.height >= innerHeight * 0.8;
  };
  const gone = async (): Promise<void> => {
    for (let i = 0; i < 16 && lingers(); i++) await new Promise((r) => setTimeout(r, 50));
    if (lingers()) last += ', its view still up';
  };
  let left = false;
  let over: MutationObserver | undefined;
  const moved = new Set<HTMLElement>([host]);
  const came = (): boolean => !!document.fullscreenElement || (!filled && fillsScreen());
  const settle = (): void => {
    if (on || !pressed || !came()) return;
    on = true;
    clearTimeout(late);
    const whole = (theirs = document.fullscreenElement);
    last = `on after ${Math.round(performance.now() - began)} ms, ${whole ? `given to ${nameOf(whole)}` : 'the window itself'}`;
    // (it was closed long ago)
    if (tooLate) return void document.exitFullscreen?.().catch(() => {}).finally(done);
    if (left) return;
    // (Esc is nibify's first, as in the window: it closes what's open over the turntable. Held down, it leaves the whole screen)
    void (navigator as { keyboard?: { lock?(keys: string[]): Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {});
    if (whole && !whole.contains(host)) {
      move(host, whole);
      over = new MutationObserver((all) => {
        // (Spotify drew its view anew, and it went with that)
        if (!host.isConnected && host.id) (document.fullscreenElement ?? document.body).append(host);
        for (const { target, addedNodes } of all)
          for (const el of target === document.body ? addedNodes : [])
            if (!left && el instanceof HTMLElement && el !== host && el.parentElement === document.body && !isReacts(el) && !/^(SCRIPT|STYLE|LINK)$/.test(el.tagName)) {
              moved.add(el);
              move(el, whole);
            }
      });
      over.observe(document.body, { childList: true });
      over.observe(whole, { childList: true });
    }
    there();
  };
  const changed = () => {
    // (the one before it, still being left)
    if (!pressed) return;
    if (!on) return settle();
    if (came()) return;
    // (over the window at once, before that is drawn)
    if (left) return void (host.id && move(host, document.body));
    last += ', left by you';
    done();
    lost();
  };
  const done = () => {
    ended = true;
    on = false;
    clearTimeout(late);
    document.removeEventListener('fullscreenchange', changed);
    removeEventListener('resize', changed);
    over?.disconnect();
    (navigator as { keyboard?: { unlock?(): void } }).keyboard?.unlock?.();
    for (const el of moved) if (el.isConnected && el.parentElement !== document.body) move(el, document.body);
    moved.clear();
  };
  document.addEventListener('fullscreenchange', changed);
  addEventListener('resize', changed);
  const late = setTimeout(() => {
    if (on) return;
    last = 'pressed, and it didn’t come';
    gaveUp = true;
    done();
    if (!left) not();
  }, COMES_MS);
  const press = () => {
    if (gaveUp || left) return;
    filled = fillsScreen();
    pressed = true;
    // (on already, by Spotify's own ways: the turntable lies in it all the same)
    if (document.fullscreenElement) settle();
    else asSpotifys(() => button?.click());
  };
  if (ending) void ending.then(press);
  else press();
  const leave = async (): Promise<void> => {
    if (ended) return gone();
    if (!pressed) return done();
    // (closed again before it had come: off as soon as it has)
    for (const end = performance.now() + LEFT_MS; !on && !gaveUp && performance.now() < end; ) {
      settle();
      if (!on) await new Promise((r) => setTimeout(r, 50));
    }
    if (!on) return void (gaveUp ? done() : (tooLate = true));
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else {
      stir();
      const all = [...document.querySelectorAll<HTMLElement>('button')].filter((b) => !host.contains(b));
      const out = all.find((b) => OUT.test(b.getAttribute('aria-label') ?? b.textContent ?? '')) ?? document.querySelector<HTMLElement>(BUTTON);
      asSpotifys(() => out?.click());
    }
    for (let i = 0; i < 20 && came(); i++) await new Promise((r) => setTimeout(r, 50));
    last += came() ? ', NOT off again' : ', off again';
    done();
    await gone();
  };
  return () => {
    if (left) return Promise.resolve();
    left = true;
    const mine = leave().finally(() => {
      if (ending === mine) ending = null;
    });
    return (ending = mine);
  };
}
