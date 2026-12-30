// The Liquid Glass look (Settings → Colours): the window's parts as panes of clear, thick glass lying on the album art. Each pane
// is a sheet of its own behind the part it's for, as large and in the same place, so nothing in Spotify's own parts is changed.
// The art behind bends at a pane's edges as through a thick rim: an SVG filter moves each point there inward, by a map drawn for
// the pane's size. nibify.css (.nib-pane) does the tint, the shine and the shade.
//
// Glass over what's really behind it (backdrop-filter) is worked out anew for the whole pane each time anything on it changes: a
// cover under the hand lifting cost nine times what it does in any other look. So while the room stands still each pane has the
// room's picture of its own (`.nib-still`), bent and drawn once, and looks through only while the room moves or fades (`glassLooks`).
import type { Unsubscribe } from '../spotify/adapter';
import { timed } from './lag';
import { every } from './beat';
import { BEND, RIM, ROUND } from './rim';

/** what lies on glass */
export const PANES: readonly [name: string, selector: string][] = [
  ['library', 'body.nib-left .Root__nav-bar'],
  ['page', '.Root__main-view'],
  ['side', '.Root__right-sidebar'],
  ['bar', "body.nib-bar .main-nowPlayingBar-container, body.nib-bar aside[data-testid='now-playing-bar']"],
];
/** the maps are drawn this much smaller: they're smooth */
const FINER = 2;
const SVG = 'http://www.w3.org/2000/svg';

/** How far inside a rounded box a point is (px, less than 0 outside), and which way is in. */
export function inside(x: number, y: number, w: number, h: number, round: number): { deep: number; nx: number; ny: number } {
  const [px, py] = [x - w / 2, y - h / 2];
  const [qx, qy] = [Math.abs(px) - w / 2 + round, Math.abs(py) - h / 2 + round];
  const [sx, sy] = [px < 0 ? 1 : -1, py < 0 ? 1 : -1];
  if (qx > 0 && qy > 0) {
    const far = Math.hypot(qx, qy) || 1;
    return { deep: round - far, nx: (sx * qx) / far, ny: (sy * qy) / far };
  }
  return qx > qy ? { deep: round - qx, nx: sx, ny: 0 } : { deep: round - qy, nx: 0, ny: sy };
}
/** How strongly it bends there, 1 at the edge to 0 where the rim ends. */
export const bends = (deep: number): number => (deep >= RIM ? 0 : (1 - Math.max(0, deep) / RIM) ** 2.4);

function mapOf(w: number, h: number, round: number): string | null {
  const canvas = document.createElement('canvas');
  const [cw, ch] = [Math.max(1, Math.round(w / FINER)), Math.max(1, Math.round(h / FINER))];
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  // fixed colour: a map, not a picture: this grey is "don't move"
  ctx.fillStyle = 'rgb(128, 128, 128)';
  ctx.fillRect(0, 0, cw, ch);
  // (only its four sides are worked out)
  const rim = Math.ceil(RIM / FINER) + 1;
  const strip = (x0: number, y0: number, sw: number, sh: number) => {
    if (sw <= 0 || sh <= 0) return;
    const img = ctx.createImageData(sw, sh);
    for (let y = 0; y < sh; y++)
      for (let x = 0; x < sw; x++) {
        const { deep, nx, ny } = inside((x0 + x + 0.5) * FINER, (y0 + y + 0.5) * FINER, w, h, round);
        const k = bends(deep);
        const i = (y * sw + x) * 4;
        img.data[i] = 128 + nx * k * 127;
        img.data[i + 1] = 128 + ny * k * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, x0, y0);
  };
  const top = Math.min(rim, ch);
  strip(0, 0, cw, top);
  strip(0, Math.max(top, ch - rim), cw, ch - Math.max(top, ch - rim));
  strip(0, top, Math.min(rim, cw), ch - 2 * rim);
  strip(Math.max(rim, cw - rim), top, Math.min(rim, cw - rim), ch - 2 * rim);
  return canvas.toDataURL('image/png');
}

const el = (name: string, attrs: Record<string, string>): SVGElement => {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

/** rooms on their way over to another now */
let fading = 0;
/** the moving art behind is drawn as seen through the panes already (lib/live.ts) */
let bentBehind = false;
const see = (sheet: HTMLElement) => {
  sheet.toggleAttribute('data-through', fading > 0);
  sheet.toggleAttribute('data-drawn', bentBehind);
};
const all = () => document.querySelectorAll<HTMLElement>('.nib-pane').forEach(see);
export function glassDrawn(on: boolean): void {
  if (on === bentBehind) return;
  bentBehind = on;
  all();
}
/** where the panes are: left, top, wide and high of each, in the window's px */
let spots: number[] = [];
export const glassSpots = (): readonly number[] => spots;
/** The room behind starts to fade over to another; what it returns says it has. */
export function glassLooks(): () => void {
  let on = true;
  fading++;
  all();
  return () => {
    if (!on) return;
    on = false;
    fading--;
    all();
  };
}

interface Pane {
  name: string;
  of: Element;
  sheet: HTMLElement;
  /** the room's picture in it, as large as the window and where the window has it */
  room: HTMLElement;
  image: SVGElement;
  /** the size its map was drawn for */
  size: string;
}

/** Lays the panes while the look is on; what it returns takes them away. */
export function layGlass(root: ParentNode = document): Unsubscribe {
  const svg = el('svg', { width: '0', height: '0', 'aria-hidden': 'true', class: 'nib-lenses' });
  document.body.appendChild(svg);
  const panes = new Map<string, Pane>();
  let later: ReturnType<typeof setTimeout> | undefined;

  const drawMaps = timed('glass rims', () => {
    for (const p of panes.values()) {
      const [w, h] = [p.sheet.offsetWidth, p.sheet.offsetHeight];
      const size = `${w}×${h}`;
      if (!w || !h || size === p.size) continue;
      const map = mapOf(w, h, ROUND);
      if (!map) continue;
      p.size = size;
      p.image.setAttribute('href', map);
      p.image.setAttribute('width', String(w));
      p.image.setAttribute('height', String(h));
      p.sheet.dataset.bent = '';
    }
  });
  const place = () => {
    const holds = root.querySelector<HTMLElement>('.Root__top-container');
    if (!holds) return;
    const zoom = (holds as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
    const from = holds.getBoundingClientRect();
    spots = [];
    for (const p of panes.values()) {
      const r = p.of.getBoundingClientRect();
      const s = p.sheet.style;
      const shown = r.width > 40 && r.height > 20;
      s.display = shown ? '' : 'none';
      if (shown) spots.push(r.left / zoom, r.top / zoom, r.width / zoom, r.height / zoom);
      s.left = `${(r.left - from.left) / zoom}px`;
      s.top = `${(r.top - from.top) / zoom}px`;
      s.width = `${r.width / zoom}px`;
      s.height = `${r.height / zoom}px`;
      p.room.style.left = `${-r.left / zoom}px`;
      p.room.style.top = `${-r.top / zoom}px`;
      p.room.style.width = `${innerWidth / zoom}px`;
      p.room.style.height = `${innerHeight / zoom}px`;
      if (p.size !== `${p.sheet.offsetWidth}×${p.sheet.offsetHeight}`) {
        // (a part being pulled wider or sliding out: its rim is drawn anew once it stands still)
        clearTimeout(later);
        later = setTimeout(drawMaps, p.size ? 160 : 0);
      }
    }
  };
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
  const drop = (p: Pane) => {
    sizes?.unobserve(p.of);
    p.sheet.remove();
    p.image.closest('filter')?.remove();
    panes.delete(p.name);
  };
  const look = () => {
    const holds = root.querySelector('.Root__top-container');
    for (const [name, selector] of PANES) {
      const of = root.querySelector(selector);
      const had = panes.get(name);
      if (had && (had.of !== of || had.sheet.parentElement !== holds)) drop(had);
      if (!of || !holds || panes.has(name)) continue;
      const id = `nib-lens-${name}`;
      const filter = svg.appendChild(el('filter', { id, x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' }));
      const image = filter.appendChild(el('feImage', { x: '0', y: '0', preserveAspectRatio: 'none', result: 'rim' }));
      filter.appendChild(el('feDisplacementMap', { in: 'SourceGraphic', in2: 'rim', scale: String(BEND * 2), xChannelSelector: 'R', yChannelSelector: 'G' }));
      const sheet = document.createElement('div');
      sheet.className = 'nib-pane';
      sheet.dataset.of = name;
      sheet.setAttribute('aria-hidden', 'true');
      sheet.style.setProperty('--lens', `url(#${id})`);
      sheet.style.borderRadius = `${ROUND}px`;
      const still = sheet.appendChild(document.createElement('div'));
      still.className = 'nib-still';
      const room = still.appendChild(document.createElement('i'));
      see(sheet);
      holds.appendChild(sheet);
      panes.set(name, { name, of, sheet, room, image, size: '' });
      sizes?.observe(of);
    }
    place();
  };
  look();
  window.addEventListener('resize', place);
  // (Spotify puts its parts in anew now and then, and one can move without changing size)
  const timer = every(timed('glass panes', look), 1000);
  return () => {
    timer();
    clearTimeout(later);
    window.removeEventListener('resize', place);
    sizes?.disconnect();
    for (const p of [...panes.values()]) drop(p);
    spots = [];
    svg.remove();
  };
}
