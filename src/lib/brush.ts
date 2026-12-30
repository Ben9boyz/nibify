// What draws with the graphics card, on whichever thread it's on (lib/card.worker.ts, or the window's where that can't be): the
// live background (`brush`, for lib/live.ts) and a theme's scene as a picture (`paintOnce`, for lib/scenes.ts).
import type { Aura } from './aura';
import { packed } from './grade';
import { cardOf, drawn, shaderOf, type Canvas, type Shader } from './shade';

/** What's drawn: the shader, and what holds for all of it */
export interface Drawing {
  code: string;
  /** a theme's scene: by day, and in this light. Null: the cover's stream, of the picture */
  theme: { light: boolean; aura: Aura | null } | null;
  flow: number;
  glass: 'dark' | 'light' | false;
  room: [number, number, number];
  veil: number;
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
/** Its pixels, and how large it lies in the window */
export interface Size {
  wide: number;
  high: number;
  box: readonly [number, number];
}
export interface Brush {
  size(to: Size): void;
  /** What it draws from now on, drawn once when it's ready; `picture` when there's a new one, the right way up for the card. */
  show(what: Drawing, picture: ImageBitmap | HTMLImageElement | null): Promise<void>;
  draw(now: Moment): void;
  stop(): void;
}

/** how slowly a theme's light turns to the next album's, seconds */
const LIGHT_S = 0.9;
/** how far the pointer has the nearest stars lean, of the window's height: some 4 pixels */
const LEAN = 0.003;

/** One for this canvas; null where the graphics card can't. `lost`: it could, and can't any more. */
export function brush(canvas: Canvas, lost: () => void): Brush | null {
  const gl = cardOf(canvas, true);
  if (!gl) return null;
  /** the cover's stream, and each theme's scene, made ready the first time it's wanted */
  const shaders = new Map<string, Promise<Shader | null>>();
  let by: Shader | null = null;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);

  let now: Drawing | null = null;
  let asked = 0;
  let box: readonly [number, number] = [1, 1];
  let last: Moment = { t: 0, going: false };
  /** the light it's in now, on its way to the scene's own: one, two, and how much */
  let light = [1, 1, 1, 1, 1, 1, 0];
  let lightAt = 0;
  canvas.addEventListener('webglcontextlost', lost);

  const self: Brush = {
    size(to) {
      box = to.box;
      if (canvas.width !== to.wide || canvas.height !== to.high) Object.assign(canvas, { width: to.wide, height: to.high });
      self.draw(last);
    },
    async show(what, picture) {
      const mine = ++asked;
      if (!shaders.has(what.code)) shaders.set(what.code, shaderOf(gl, what.code));
      const shader = await shaders.get(what.code)!;
      if (gl.isContextLost()) return;
      if (!shader) return lost();
      // (laid down even when something else is asked for by now: that may be of the same picture)
      if (picture) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !('close' in picture));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
        if ('close' in picture) picture.close();
      }
      if (mine !== asked) return;
      now = what;
      if (by !== shader) gl.useProgram(shader.program);
      by = shader;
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
        gl.uniform2f(place('win'), ...box);
        gl.uniform4fv(place('pane'), Array.from({ length: 16 }, (_, i) => at.panes?.[i] ?? 0));
      }
      // (carried less far, too, or farther)
      gl.uniform1f(place('strong'), 0.5 + (at.strength ?? 50) / 100);
      if (now.theme) {
        gl.uniform1f(place('day'), now.theme.light ? 1 : 0);
        const time = performance.now();
        const { one, two, much } = now.theme.aura ?? { one: light.slice(0, 3), two: light.slice(3, 6), much: 0 };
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
      gl.uniform3f(place('room'), ...now.room);
      gl.uniform1f(place('veil'), now.veil);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    stop() {
      asked++;
      now = null;
      canvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return self;
}

export interface Once {
  code: string;
  wide: number;
  high: number;
  t: number;
  light: boolean;
  aura: Aura | null;
}
/** One picture of a scene, packed (a data: URL). Null where it can't be painted (in an album's light: nor by the processor,
 *  which would have to for each). */
export async function paintOnce({ code, wide, high, t, light, aura }: Once): Promise<string | null> {
  const canvas: Canvas = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  let gl = cardOf(canvas, true, true);
  // (no card to speak of: smaller, which the processor has done in half a second)
  const less = gl ? 1 : Math.min(1, 1200 / wide);
  if (!aura) gl ??= cardOf(canvas, false, true);
  if (!gl) return null;
  Object.assign(canvas, { width: Math.round(wide * less), height: Math.round(high * less) });
  try {
    const shader = await shaderOf(gl, code);
    if (!shader) return null;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(shader.program);
    gl.uniform2f(shader.place('size'), canvas.width, canvas.height);
    gl.uniform1f(shader.place('t'), t);
    gl.uniform1f(shader.place('day'), light ? 1 : 0);
    if (aura) {
      gl.uniform3f(shader.place('one'), ...aura.one);
      gl.uniform3f(shader.place('two'), ...aura.two);
      gl.uniform1f(shader.place('much'), aura.much);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    await drawn(gl);
    return await packed(canvas, 0.92);
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
