// The live background's own picture (Settings → Colours → Live background): the playing cover flowing like coloured water
// behind the room, drawn by the graphics card (a WebGL shader). Blurred deeply, it is a slow, folding stream of the cover's
// colours; the clearer it is, the more it is the cover itself, seen through moving water. Each beat of the song sends a swell
// through it (lib/dance.ts keeps the time). The room's own colour is laid over it here, as nibify.css does over the still one,
// so the text reads on it just as well.

import type { Aura } from './aura';
import { sceneCode } from './scenes';
import { cardOf, shaderOf, type Shader } from './shade';
import type { Theme } from './themes';

const FRAG = `
precision highp float;
uniform sampler2D pic;
uniform vec2 size;
uniform float t;
uniform float beat;
uniform float since;
uniform float flow;
uniform vec3 room;
uniform float veil;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// (past its edge the picture comes back mirrored: no edge is ever seen)
vec3 look(vec2 p) { vec2 q = p + 0.5; return texture2D(pic, 1.0 - abs(mod(q, 2.0) - 1.0)).rgb; }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / max(size.x, size.y);

  // the stream: the place looked at folded over itself, slowly
  vec2 q = p;
  for (int i = 1; i < 4; i++) {
    float k = float(i);
    q += vec2(sin(q.y * (4.1 * k) + t * (0.23 + 0.05 * k) + k), cos(q.x * (3.7 * k) - t * (0.19 + 0.04 * k) + 2.0 * k)) * 0.11 / k;
  }
  // each beat swells from a place that wanders
  vec2 heart = 0.3 * vec2(cos(t * 0.21), 0.6 * sin(t * 0.27));
  float near = exp(-7.0 * dot(p - heart, p - heart));
  q -= (q - heart) * beat * 0.42 * near;

  // still water over it: small waves, and a ring going out on the beat
  vec2 w = vec2(sin(p.y * 13.0 + t * 0.9) + 0.6 * sin(p.y * 23.0 - t * 1.3 + p.x * 9.0), cos(p.x * 11.0 - t * 0.8) + 0.6 * cos(p.x * 21.0 + t * 1.1 - p.y * 7.0)) * 0.0042;
  float r = length(p) + 0.0001;
  float ring = exp(-90.0 * pow(r - since * 0.62, 2.0)) * (1.0 - smoothstep(0.3, 1.0, since));
  vec2 clear = p * (0.965 + 0.012 * sin(t * 0.17)) + w - (p / r) * ring * beat * 0.05;

  vec3 one = look(turn(0.35 * sin(t * 0.05)) * q * 0.86 + 0.09 * vec2(sin(t * 0.07), cos(t * 0.09)));
  vec3 two = look(turn(2.4 + t * 0.045) * q * 1.12 - 0.12 * vec2(cos(t * 0.06), sin(t * 0.08)));
  float fold = smoothstep(0.32, 0.68, 0.5 + 0.5 * sin(q.x * 5.0 + q.y * 3.4 + t * 0.31));
  vec3 stream = mix(one, two, fold);
  vec3 water = look(clear);
  vec3 c = flow > 0.99 ? stream : mix(water, stream, flow * (0.35 + 0.65 * fold));

  c = mix(c, room, veil);
  // (a grain too fine to see, or so soft a picture shows its steps)
  c += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 160.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface Scene {
  /** a theme's own scene (lib/scenes.ts), in place of the picture */
  theme?: Theme;
  /** …in the playing album's light (lib/aura.ts) */
  aura?: Aura | null;
  /** the cover as the room has it (a data: URL) */
  picture: string;
  /** #rrggbb, laid over it this much (0 to 1) */
  room: string;
  veil: number;
  /** 1: all stream; 0: the cover, under water */
  flow: number;
  /** how much of the beat it feels (0 to 1) */
  pulse: number;
}
export interface Beat {
  /** seconds, at the song's pace */
  t: number;
  /** how strong the beat is now (0 to 1), and how long since it fell (in beats) */
  beat: number;
  since: number;
  /** under way: a new album's light comes up; at rest it's there at once */
  going: boolean;
}
export interface Painter {
  readonly canvas: HTMLCanvasElement;
  /** what it shows from the next picture on; resolves when that's ready to be drawn */
  show(scene: Scene): Promise<void>;
  draw(now: Beat): void;
  ready(): boolean;
  stop(): void;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** how slowly a theme's light turns to the next album's, seconds */
const LIGHT_S = 0.9;
/** how large it is drawn, at most: a stream has nothing finer to show, water has */
const WIDE = ({ flow, theme }: Scene) => (theme ? 1600 : flow > 0.99 ? 640 : flow > 0.2 ? 1100 : 1920);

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
  const fit = () => {
    if (!now || !box.w) return;
    const wide = Math.min(box.w, WIDE(now));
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
  let last: Beat = { t: 0, beat: 0, since: 1, going: false };
  /** the light it's in now, on its way to the scene's own: one, two, and how much */
  let light = [1, 1, 1, 1, 1, 1, 0];
  let lightAt = 0;
  canvas.addEventListener('webglcontextlost', lost);
  floor.appendChild(canvas);

  const self: Painter = {
    canvas,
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
      gl.uniform1f(place('beat'), at.beat * now.pulse);
      gl.uniform1f(place('since'), at.since);
      gl.uniform1f(place('flow'), now.flow);
      if (now.theme) {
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
