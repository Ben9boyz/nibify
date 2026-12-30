// The text in sight going to the new room's colours along with the background, as the record changes: each fades from the
// colour it had to the one it gets. On the parts themselves, not the room's tokens: a token changed has the whole window
// styled again, on every step of a fade. Nor by fading a picture of the window (a view transition): nothing under one
// can be pressed until it's done.

/** more than this in sight (a long list of small text): the rest simply change */
const MOST = 500;
/** a change too small to see is made at once: how far apart two colours are, of 765 */
export const SEEN = 60;
const ID = 'nib-turn';

let last = '';
/** for the report: the last turn, how many parts and what finding them took */
export const textTurned = (): string => last || '(none yet)';

const parts = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
/** how far apart two colours are as the browser writes them (`rgb()` 0–255, `color(srgb)` 0–1) */
export function apart(a: string, b: string): number {
  const [x, y] = [a, b].map((c) => parts(c).slice(0, 3).map((v) => (c.startsWith('color(') ? v * 255 : v)));
  return x!.length < 3 || y!.length < 3 ? 0 : x!.reduce((sum, v, i) => sum + Math.abs(v - y![i]!), 0);
}

/** what holds text of its own, or is an icon, and is in the window */
function inSight(): Element[] {
  const found = new Set<Element>();
  const { innerWidth: w, innerHeight: h } = window;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === Node.TEXT_NODE) return n.nodeValue!.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'svg') return NodeFilter.FILTER_ACCEPT;
      // (nor what sleeps behind full screen: asked where it is, all of it would be laid out for that)
      if (tag === 'script' || tag === 'style' || el.classList.contains('nib-asleep')) return NodeFilter.FILTER_REJECT;
      // (a whole shelf further down, a view that's put away: nothing in it is looked at, nor asked where it is)
      const r = el.getBoundingClientRect();
      if (r.width && r.height ? r.bottom <= 0 || r.top >= h || r.right <= 0 || r.left >= w : el.checkVisibility?.() === false && getComputedStyle(el).display !== 'contents') return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_SKIP;
    },
  });
  while (found.size < MOST && walk.nextNode()) {
    const n = walk.currentNode;
    const el = n.nodeType === Node.TEXT_NODE ? n.parentElement! : (n as Element);
    if (found.has(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.bottom > 0 && r.top < h && r.right > 0 && r.left < w) found.add(el);
  }
  return [...found];
}

/** the colours the room writes in, as they're set on the window */
const INKS = ['--nib-ink', '--nib-muted', '--nib-brass', '--nib-cream', '--nib-on-cream', '--nib-on-brass'];
const inks = () => {
  const { style, dataset } = document.documentElement;
  return [...INKS.map((k) => style.getPropertyValue(k)), dataset.ground, dataset.nibLook, dataset.nibScene].join();
};

/** Makes `change` (the room's new colours), and has the text in sight go there over `ms`. */
export function turnText(change: () => void, ms: number, easing: string): void {
  const began = performance.now();
  const was = inSight().map((el) => [el, getComputedStyle(el).color] as const);
  const looked = performance.now() - began;
  const wrote = inks();
  change();
  // (only what's behind changed, its blur or whether it moves: not all read a second time to find that out)
  if (inks() === wrote) return void (last = `the same colours, ${was.length} parts in sight, ${Math.round(looked)} ms`);
  // (a frame on, still before anything is drawn: what else answers to the new room, legible.ts, has by then)
  requestAnimationFrame(() => {
    // (all read, then all begun: one begun between two reads would have the next style the page again)
    const from = performance.now();
    const turns = was.map(([el, colour]) => [el, colour, el.isConnected ? running(el) : undefined] as const);
    for (const [, , old] of turns) old?.cancel();
    // (a button with a fade of its own for being hovered: it would read as not having changed, and go on its own time)
    for (const t of document.getAnimations?.() ?? []) if ((t as CSSTransition).transitionProperty === 'color') t.finish();
    const to = turns.filter(([el, colour]) => el.isConnected && apart(colour, getComputedStyle(el).color) > SEEN);
    for (const [el, colour] of to) el.animate([{ color: colour }, {}], { duration: ms, easing, id: ID });
    last = `${to.length} of ${was.length} parts in sight, ${Math.round(looked)} + ${Math.round(performance.now() - from)} ms`;
  });
}

const running = (el: Element) => el.getAnimations?.().find((a) => a.id === ID);
