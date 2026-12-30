// The live background's own picture (Settings → Colours → Live background): the playing cover flowing round behind the room
// like ink in slow water, drawn by the graphics card (a WebGL shader). Its colours are carried along by currents that wind
// round each other, always onwards and never back. Blurred deeply, all there is to see is that stream; the clearer it is,
// the more it is the cover itself, only stirred. The song's tempo is how fast it flows (lib/dance.ts keeps the time): nothing
// in it jumps or swells. The room's own colour is laid over it here, as nibify.css does over the still one, so the text reads
// on it just as well.

import type { Aura } from './aura';
import { brush, type Brush, type Moment } from './brush';
import type { FromLive, ToLive } from './card.worker';
import CardWorker from './card.worker?worker&inline';
import { sceneCode } from './scenes';
import { BEND, RIM, ROUND } from './rim';
import type { Painted } from './themes';

const FRAG = `
precision highp float;
uniform sampler2D pic;
uniform vec2 size;
uniform float t;
uniform float flow;
uniform float strong;
uniform vec3 room;
uniform float veil;
// Liquid Glass: 0 none, 1 in a dark room, 2 in a light one; and its panes (left, top, wide, high) in the window's own px
uniform float glass;
uniform vec2 win;
uniform vec4 pane[4];

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// (past its edge the picture comes back mirrored: no edge is ever seen)
vec3 look(vec2 p) { vec2 q = p + 0.5; return texture2D(pic, 1.0 - abs(mod(q, 2.0) - 1.0)).rgb; }

// one whirl: water going round \`at\`, fastest a little way out
vec2 whirl(vec2 p, vec2 at, float size, float speed) {
  vec2 d = p - at;
  return vec2(-d.y, d.x) * speed * exp(-dot(d, d) / (size * size));
}
// the currents: a few whirls, neighbours turning opposite ways as cogs do, themselves on slow rounds; and a stream between
vec2 current(vec2 p) {
  float a = t * 0.05;
  vec2 v = whirl(p, vec2(-0.27 + 0.08 * cos(a), 0.05 + 0.09 * sin(a)), 0.27, 1.0);
  v += whirl(p, vec2(0.25 + 0.09 * sin(a * 0.8), -0.04 + 0.08 * cos(a * 0.8)), 0.3, -0.9);
  v += whirl(p, vec2(0.02 + 0.14 * cos(a * 0.6 + 2.0), 0.3), 0.2, 0.75);
  v += whirl(p, vec2(-0.03 - 0.14 * cos(a * 0.7), -0.3), 0.2, 0.7);
  v += 0.045 * vec2(sin(p.y * 6.0 + a * 1.7), sin(p.x * 5.0 - a * 1.3));
  return v;
}
// where what is here now was \`ago\` seconds back, up the current
vec2 back(vec2 p, float ago) {
  // (only stirred, it doesn't go far: a couple of steps have it)
  float steps = flow < 0.1 ? 2.0 : flow < 0.6 ? 5.0 : 8.0;
  float h = ago / steps;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= steps) break;
    vec2 half1 = p - current(p) * h * 0.5;
    p -= current(half1) * h;
  }
  return p;
}
// the picture carried by the currents. It can't be carried for ever (it would be drawn out to threads), so two of it are, each
// taken up afresh while the other is the one that's seen; and not everywhere at once, so no moment of it can be told
vec3 carried(vec2 p, float reach, float round1, float size) {
  float at = t / round1 + 0.5 * sin(p.x * 2.6 + 1.0) * cos(p.y * 3.1);
  float a = fract(at), b = fract(at + 0.5);
  vec2 on = vec2(cos(t * 0.021), sin(t * 0.027)) * 0.12 * size;
  mat2 slow = turn(t * 0.018 * size);
  // (each time from another place, so it isn't the same again)
  vec2 na = 0.31 * size * vec2(sin(floor(at) * 2.4), cos(floor(at) * 2.4));
  vec2 nb = 0.31 * size * vec2(sin(floor(at + 0.5) * 2.4 + 1.2), cos(floor(at + 0.5) * 2.4 + 1.2));
  vec3 one = look(slow * back(p, a * reach) * (1.0 - 0.12 * size) + on + na);
  vec3 two = look(slow * back(p, b * reach) * (1.0 - 0.12 * size) + on + nb);
  return mix(one, two, smoothstep(0.15, 0.85, abs(2.0 * a - 1.0)));
}

vec2 glide(vec2 p) {
  float by = clamp(0.5 + 0.5 * strong, 0.5, 1.5);
  vec2 on = vec2(sin(t * 0.09), 0.7 * cos(t * 0.07)) * 0.03 * by;
  return p * (0.94 - 0.03 * by * cos(t * 0.05)) + on;
}

// a pane's thick rim, as lib/liquid.ts has it: how far inward the picture is looked at (px), and how much of this point is glass
vec3 rim(vec2 at) {
  vec3 bent = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 b = pane[i];
    if (b.z <= 0.0) continue;
    vec2 d = at - b.xy - 0.5 * b.zw;
    vec2 q = abs(d) - 0.5 * b.zw + ${ROUND}.0;
    vec2 far = max(q, 0.0);
    float deep = ${ROUND}.0 - (min(q.x, q.y) > 0.0 ? length(far) : max(q.x, q.y));
    if (deep < 0.0) continue;
    vec2 to = min(q.x, q.y) > 0.0 ? normalize(far) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    float k = pow(1.0 - min(1.0, deep / ${RIM}.0), 2.4);
    bent = vec3(-sign(d) * to * k * ${BEND}.0, min(1.0, deep));
  }
  return bent;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / max(size.x, size.y);
  vec3 lens = vec3(0.0);
  // (only where there's glass is \`win\` said: divided by, unsaid, every point was the same dot of the picture)
  if (glass > 0.5) {
    lens = rim(vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size * win);
    p += vec2(lens.x, -lens.y) / max(win.x, win.y);
  }
  // (the cover itself keeps its place and is only stirred; the stream is carried far, but not till it's drawn out to threads)
  // (hardly blurred it's a picture you know: melted it looked broken, so it only glides, as if you moved past it)
  vec3 c = flow < 0.1 ? look(glide(p)) : carried(p, mix(0.4, 7.0, flow) * min(strong, 1.12), mix(9.0, 14.0, flow), flow);
  // (two of it over each other are duller than either)
  c = clamp(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.0 + 0.3 * flow), 0.0, 1.0);

  c = mix(c, room, veil);
  if (glass > 0.5) {
    // (the art behind it all, toned as nibify.css --nib-tone has it; and through a pane as --nib-pane-tone does)
    c = glass < 1.5 ? mix(c, room * 0.5, 0.46) : mix(c, room, 0.42);
    vec3 seen = glass < 1.5 ? c * 0.88 : c;
    c = mix(c, clamp(mix(vec3(dot(seen, vec3(0.213, 0.715, 0.072))), seen, glass < 1.5 ? 1.35 : 1.4), 0.0, 1.0), lens.z);
  }
  // (a grain too fine to see, or so soft a picture shows its steps)
  c += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 160.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface Scene {
  /** a theme's own scene (lib/scenes.ts), in place of the picture */
  theme?: Painted;
  /** …and whether it's the light version of it */
  light?: boolean;
  /** …in the playing album's light (lib/aura.ts) */
  aura?: Aura | null;
  /** the cover as the room has it (a data: URL) */
  picture: string;
  /** #rrggbb, laid over it this much (0 to 1) */
  room: string;
  veil: number;
  /** 1: all stream; 0: the cover, under water */
  flow: number;
  /** Liquid Glass, in a dark room or a light one: toned, and bent at the panes (`Moment.panes`), here */
  glass?: 'dark' | 'light' | false;
}
export type { Moment };
export interface Painter {
  /** its last picture, to copy; and how many pixels that has */
  readonly canvas: HTMLCanvasElement;
  readonly size: readonly [wide: number, high: number];
  /** what it shows from the next picture on; resolves when that's ready to be drawn */
  show(scene: Scene): Promise<void>;
  draw(now: Moment): void;
  /** drawn in another floor from now on, the same picture going on */
  into(floor: HTMLElement): void;
  /** too much for this card: fewer pixels from now on. False when it's as small as it gets */
  less(): boolean;
  ready(): boolean;
  stop(): void;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** how large it is drawn, at most: a stream has nothing finer to show, water has; stars are drawn pixel for pixel */
const WIDE = ({ flow, theme, glass }: Scene) => (theme === 'starlight' ? 3840 : theme ? 1600 : glass ? 1280 : flow > 0.99 ? 640 : flow > 0.2 ? 1100 : 1920);

/** the thread they're all drawn on (lib/card.worker.ts); null: there's none to be had, and it's done on this one */
let thread: Worker | null | undefined;
const heard = new Map<number, { shown(show: number): void; lost(): void; alone(): Promise<void> }>();
let count = 0;
function threadOf(): Worker | null {
  if (thread !== undefined) return thread;
  try {
    if (typeof Worker !== 'function' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return (thread = null);
    thread = new CardWorker();
    thread.onmessage = ({ data }: MessageEvent<FromLive>) => {
      if (data.lost) heard.get(data.live)?.lost();
      else heard.get(data.live)?.shown(data.shown!);
    };
    // (Spotify won't have it, or it broke: everyone on it goes on here)
    thread.onerror = () => {
      thread?.terminate();
      thread = null;
      for (const one of [...heard.values()]) void one.alone();
    };
  } catch {
    thread = null;
  }
  return thread;
}
/** for the Report */
export const liveWhere = (): string => (thread ? 'on its own thread' : 'on the window’s own thread');

/** One that draws on that thread, as `brush` does on this one. */
function brushAside(on: Worker, canvas: HTMLCanvasElement, lost: () => void, alone: () => Promise<void>): Brush {
  const live = ++count;
  const send = (m: ToLive, move: Transferable[] = []) => on.postMessage(m, move);
  const off = canvas.transferControlToOffscreen();
  send({ live, canvas: off }, [off]);
  let shows = 0;
  const waiting = new Map<number, () => void>();
  heard.set(live, {
    lost,
    alone: async () => {
      heard.delete(live);
      await alone();
      // (whoever still waits for a picture from there has it now)
      for (const done of waiting.values()) done();
    },
    shown: (show) => {
      waiting.get(show)?.();
      waiting.delete(show);
    },
  });
  return {
    size: (size) => send({ live, size }),
    show: (what, picture) =>
      new Promise((done) => {
        waiting.set(++shows, done);
        send({ live, show: shows, what, picture: picture as ImageBitmap | null }, picture ? [picture as ImageBitmap] : []);
      }),
    draw: (now) => send({ live, draw: now }),
    stop() {
      heard.delete(live);
      send({ live, stop: true });
    },
  };
}

/** Draws into `floor`. Null where the graphics card can't, `lost` where that's only found out later (the pieces of lib/dance.ts
 *  move instead). */
export function painter(floor: HTMLElement, lost: () => void): Painter | null {
  let canvas = document.createElement('canvas');
  let by: Brush | null = null;
  let aside = false;
  /** on that thread where there is one */
  const begin = (): boolean => {
    const on = threadOf();
    aside = !!on;
    by = on ? brushAside(on, canvas, lost, alone) : brush(canvas, lost);
    return !!by;
  };
  // (a canvas that was handed over can't be drawn on here: a new one in its place)
  const alone = async () => {
    const fresh = document.createElement('canvas');
    canvas.replaceWith(fresh);
    canvas = fresh;
    pictured = '';
    if (!begin()) return lost();
    now = null;
    if (to) await self.show(to);
  };
  if (!begin()) return null;

  /** what's shown, and what is to be */
  let now: Scene | null = null;
  let to: Scene | null = null;
  let asked = 0;
  let pictured = '';
  let box = { w: 0, h: 0 };
  let size: readonly [number, number] = [0, 0];
  /** of the size it's drawn at, for a card that can't keep up */
  let share = 1;
  const fit = (of: Scene | null) => {
    if (!of || !box.w) return;
    const real = of.theme === 'starlight' ? box.w * (devicePixelRatio || 1) : box.w;
    const wide = Math.round(Math.min(real, WIDE(of) * share));
    size = [wide, Math.max(1, Math.round((wide * box.h) / box.w))];
    by?.size({ wide: size[0], high: size[1], box: [box.w, box.h] });
  };
  const sized = new ResizeObserver(([e]) => {
    box = { w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) };
    fit(now ?? to);
  });
  sized.observe(floor);
  floor.appendChild(canvas);

  const self: Painter = {
    get canvas() {
      return canvas;
    },
    get size() {
      return size;
    },
    into(to) {
      sized.disconnect();
      to.appendChild(canvas);
      sized.observe(to);
    },
    less() {
      if (!now || size[0] < 1000) return false;
      share = (size[0] * 0.75) / WIDE(now);
      fit(now);
      return true;
    },
    ready: () => !!now && size[0] > 1,
    async show(scene) {
      const mine = ++asked;
      to = scene;
      let picture: ImageBitmap | HTMLImageElement | null = null;
      if (!scene.theme && pictured !== scene.picture) {
        const img = new Image();
        img.src = scene.picture;
        await img.decode().catch(() => {});
        if (mine !== asked || !img.naturalWidth) return;
        // (the card counts from the foot up)
        picture = aside ? await createImageBitmap(img, { imageOrientation: 'flipY' }).catch(() => null) : img;
        if (mine !== asked || !picture) return;
        pictured = scene.picture;
      }
      if (!now) fit(scene);
      await by?.show({ code: scene.theme ? sceneCode(scene.theme) : FRAG, theme: scene.theme ? { light: !!scene.light, aura: scene.aura ?? null } : null, flow: scene.flow, glass: scene.glass || false, room: rgb(scene.room), veil: scene.veil }, picture);
      if (mine !== asked) return;
      now = scene;
      fit(now);
    },
    draw: (at) => by?.draw(at),
    stop() {
      asked++;
      sized.disconnect();
      canvas.remove();
      by?.stop();
      by = null;
    },
  };
  return self;
}
