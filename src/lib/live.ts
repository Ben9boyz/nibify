// The live background's own picture (Settings → Colours → Live background): the playing cover flowing round behind the room
// like ink in slow water, drawn by the graphics card (a WebGL shader). Its colours are carried along by currents that wind
// round each other, always onwards and never back. Blurred deeply, all there is to see is that stream; the clearer it is,
// the more it is the cover itself, only stirred. The song's tempo is how fast it flows (lib/dance.ts keeps the time): nothing
// in it jumps or swells. The room's own colour is laid over it here, as nibify.css does over the still one, so the text reads
// on it just as well.

import type { Aura } from './aura';
import { sceneCode } from './scenes';
import { BEND, RIM, ROUND } from './rim';
import { cardOf, shaderOf, type Shader } from './shade';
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
  vec3 lens = glass > 0.5 ? rim(vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size * win) : vec3(0.0);
  p += vec2(lens.x, -lens.y) / max(win.x, win.y);
  // (the cover itself keeps its place and is only stirred; the stream is carried far)
  vec3 c = carried(p, mix(0.4, 7.0, flow) * strong, mix(9.0, 14.0, flow), flow);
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
export interface Moment {
  /** seconds, at the song's pace */
  t: number;
  /** under way: a new album's light comes up; at rest it's there at once */
  going: boolean;
  /** where the pointer is, from the window's middle: -1 to 1 either way */
  lean?: readonly [number, number];
  /** how much it moves, 0 to 100 (50 where it isn't said) */
  strength?: number;
  /** the panes of glass over it: left, top, wide and high of each, in the window's px (lib/liquid.ts) */
  panes?: readonly number[];
}
export interface Painter {
  readonly canvas: HTMLCanvasElement;
  /** what it shows from the next picture on; resolves when that's ready to be drawn */
  show(scene: Scene): Promise<void>;
  draw(now: Moment): void;
  /** too much for this card: fewer pixels from now on. False when it's as small as it gets */
  less(): boolean;
  ready(): boolean;
  stop(): void;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** how slowly a theme's light turns to the next album's, seconds */
const LIGHT_S = 0.9;
/** how far the pointer has the nearest stars lean, of the window's height: some 4 pixels */
const LEAN = 0.003;
/** how large it is drawn, at most: a stream has nothing finer to show, water has; stars are drawn pixel for pixel */
const WIDE = ({ flow, theme, glass }: Scene) => (theme === 'starlight' ? 3840 : theme ? 1600 : glass ? 1280 : flow > 0.99 ? 640 : flow > 0.2 ? 1100 : 1920);

/** Draws into `floor`. Null where the graphics card can't (the pieces of lib/dance.ts move instead). */
export function painter(floor: HTMLElement, lost: () => void): Painter | null {
  const canvas = document.createElement('canvas');
  const gl = cardOf(canvas, true);
  if (!gl) return null;
  /** the cover's stream, and each theme's scene, made ready the first time it's wanted */
  const shaders = new Map<string, Promise<Shader | null>>();
  let by: Shader | null = null;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  let now: Scene | null = null;
  let asked = 0;
  let pictured = '';
  let box = { w: 0, h: 0 };
  /** of the size it's drawn at, for a card that can't keep up */
  let share = 1;
  const fit = () => {
    if (!now || !box.w) return;
    const real = now.theme === 'starlight' ? box.w * (devicePixelRatio || 1) : box.w;
    const wide = Math.round(Math.min(real, WIDE(now) * share));
    const high = Math.max(1, Math.round((wide * box.h) / box.w));
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high });
  };
  const sized = new ResizeObserver(([e]) => {
    box = { w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) };
    fit();
    if (now) again?.();
  });
  sized.observe(floor);
  let again: (() => void) | null = null;
  let last: Moment = { t: 0, going: false };
  /** the light it's in now, on its way to the scene's own: one, two, and how much */
  let light = [1, 1, 1, 1, 1, 1, 0];
  let lightAt = 0;
  canvas.addEventListener('webglcontextlost', lost);
  floor.appendChild(canvas);

  const self: Painter = {
    canvas,
    less() {
      if (!now || canvas.width < 1000) return false;
      share = (canvas.width * 0.75) / WIDE(now);
      fit();
      return true;
    },
    ready: () => !!now && canvas.width > 1,
    async show(scene) {
      const mine = ++asked;
      const code = scene.theme ?? '';
      if (!shaders.has(code)) shaders.set(code, shaderOf(gl, scene.theme ? sceneCode(scene.theme) : FRAG));
      const shader = await shaders.get(code)!;
      if (mine !== asked || gl.isContextLost()) return;
      if (!shader) return lost();
      if (!scene.theme && pictured !== scene.picture) {
        const img = new Image();
        img.src = scene.picture;
        await img.decode().catch(() => {});
        if (mine !== asked || gl.isContextLost() || !img.naturalWidth) return;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        pictured = scene.picture;
      }
      now = scene;
      if (by !== shader) gl.useProgram(shader.program);
      by = shader;
      fit();
      self.draw(last);
    },
    draw(at) {
      last = at;
      if (!now || !by || gl.isContextLost()) return;
      const place = by.place;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(place('size'), canvas.width, canvas.height);
      gl.uniform1f(place('t'), at.t);
      gl.uniform1f(place('flow'), now.flow);
      gl.uniform1f(place('glass'), now.glass ? (now.glass === 'dark' ? 1 : 2) : 0);
      if (now.glass) {
        gl.uniform2f(place('win'), box.w, box.h);
        gl.uniform4fv(place('pane'), Array.from({ length: 16 }, (_, i) => at.panes?.[i] ?? 0));
      }
      // (carried less far, too, or farther)
      gl.uniform1f(place('strong'), 0.5 + (at.strength ?? 50) / 100);
      if (now.theme) {
        gl.uniform1f(place('day'), now.light ? 1 : 0);
        const time = performance.now();
        const { one, two, much } = now.aura ?? { one: light.slice(0, 3), two: light.slice(3, 6), much: 0 };
        // (from none, it's only the strength that comes up)
        const k = at.going ? 1 - Math.exp(-Math.min(0.1, (time - lightAt) / 1000) / LIGHT_S) : 1;
        const hue = light[6]! < 0.02 ? 1 : k;
        light = [...one, ...two, much].map((to, i) => light[i]! + (to - light[i]!) * (i === 6 ? k : hue));
        lightAt = time;
        gl.uniform3fv(place('one'), light.slice(0, 3));
        gl.uniform3fv(place('two'), light.slice(3, 6));
        gl.uniform1f(place('much'), light[6]!);
        gl.uniform2f(place('lean'), (at.lean?.[0] ?? 0) * LEAN, (at.lean?.[1] ?? 0) * LEAN);
      }
      gl.uniform3f(place('room'), ...rgb(now.room));
      gl.uniform1f(place('veil'), now.veil);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    stop() {
      asked++;
      sized.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  again = () => self.draw(last);
  return self;
}
