// Forest's branches (lib/vines.ts), laid round the Now Playing panel and the bottom bar while the panels are Forest's: in the
// ready-made theme, and in one of your own with its panels. Drawn when a size changes and never else: the leaves' colours are the
// style sheet's, so a new album only recolours them, and playing costs nothing.
import type { Unsubscribe } from '../spotify/adapter';
import { every } from './beat';
import { settings } from './settings.svelte';
import { drawn, PAD, treeRound, type Round } from './vines';

const ON: Record<Round, string> = { panel: '.Root__right-sidebar', bar: ".Root__now-playing-bar :is(.main-nowPlayingBar-container, aside[data-testid='now-playing-bar'])" };
const KINDS = Object.keys(ON) as Round[];
const LOOK_MS = 500;

/** the player's panels are of Forest's wood */
export const wooden = (): boolean => (settings.look === 'custom' ? settings.design.parts.panels : settings.look) === 'forest';

export function startVines(): Unsubscribe {
  const stop = $effect.root(() => {
    $effect(() => {
      if (wooden()) return grow();
    });
  });
  return stop;
}

function grow(): () => void {
  const host = document.createElement('div');
  host.className = 'nib-vines';
  host.setAttribute('aria-hidden', 'true');
  const on = new Map<Round, { el: Element | null; svg: SVGSVGElement; size: string; at: string }>();
  for (const kind of KINDS) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    host.append(svg);
    on.set(kind, { el: null, svg, size: '', at: '' });
  }
  let frame = 0;
  const lay = () => {
    frame = 0;
    // (all looked at first, then written: the window is laid out once)
    const seen = KINDS.map((kind) => ({ kind, box: on.get(kind)!.el?.getBoundingClientRect() }));
    for (const { kind, box } of seen) {
      const one = on.get(kind)!;
      const [w, h] = [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
      const size = `${w} ${h}`;
      if (size !== one.size) {
        one.size = size;
        const tree = treeRound(kind, w, h);
        one.svg.style.display = tree ? '' : 'none';
        one.svg.innerHTML = tree ? drawn(tree) : '';
        one.svg.setAttribute('width', `${w + 2 * PAD}`);
        one.svg.setAttribute('height', `${h + 2 * PAD}`);
        one.svg.setAttribute('viewBox', `${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}`);
      }
      const at = box ? `translate(${Math.round(box.left - PAD)}px, ${Math.round(box.top - PAD)}px)` : '';
      if (at !== one.at) one.svg.style.transform = one.at = at;
    }
  };
  const soon = () => (frame ||= requestAnimationFrame(lay));
  const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
  // (Spotify puts the panel in and takes it out; opened or closed, the one beside it moves)
  const find = () => {
    const root = document.querySelector('.Root__top-container');
    if (root && host.parentElement !== root) root.append(host);
    for (const kind of KINDS) {
      const one = on.get(kind)!;
      const el = document.querySelector(ON[kind]);
      if (el === one.el) continue;
      if (one.el) sized?.unobserve(one.el);
      if (el) sized?.observe(el);
      one.el = el;
    }
    soon();
  };
  find();
  const off = every(find, LOOK_MS);
  addEventListener('resize', soon);
  return () => {
    off();
    sized?.disconnect();
    removeEventListener('resize', soon);
    if (frame) cancelAnimationFrame(frame);
    host.remove();
  };
}
