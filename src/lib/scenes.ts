// What a theme is a picture of (lib/themes.ts): a night sky with northern lights, pines in the mist, the sun going into the
// sea… Each painted by the graphics card from a few lines of GLSL, no picture files: once as the room's still background, and
// 30 times a second where Live background is on (lib/live.ts). No light in it is brighter (in a light one: darker) than the
// room's text can lie on, but for specks: `shows` in themes.ts says how far each goes, test/scenes.test.ts what it's made of.
import type { Aura } from './aura';
import { packed } from './grade';
import { cardOf, shaderOf } from './shade';
import type { Painted } from './themes';

/** what they're all painted with. p: 0,0 at the bottom left, 1 high, `wide` wide */
export const BRUSHES = `
// 0 in the dark version, 1 in the light one; and what a thing is in each
uniform float day;
vec3 dn(vec3 night, vec3 light) { return mix(night, light, day); }
uniform vec3 one;
uniform vec3 two;
uniform float much;
// a light in the playing album's colour (lib/aura.ts), this much of it, and no brighter for it
vec3 aura(vec3 light, vec3 of, float k) { return mix(light, of * dot(light, vec3(0.299, 0.587, 0.114)), k * much); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloud(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; } return s; }
float ridge(float x, float n) { return noise(vec2(x, n)) * 0.62 + noise(vec2(x * 2.3 + 7.0, n)) * 0.27 + noise(vec2(x * 5.1, n)) * 0.11; }
`;

/** each: vec3 scene(vec2 p, float wide, float t, float px) — px: how large a pixel is */
export const SCENES: Record<Painted, string> = {
  // stars, the northern lights, and a lake under the hills
  midnight: `
float stars(vec2 p, float n, float t) {
  vec2 g = p * n, i = floor(g), f = fract(g) - 0.5;
  float r = hash(i);
  vec2 at = (vec2(hash(i + 3.1), hash(i + 7.7)) - 0.5) * 0.7;
  float big = pow(hash(i + 1.3), 8.0);
  float d = length(f - at) / n;
  float glint = 0.72 + 0.28 * sin(t * (0.6 + 2.0 * r) + r * 40.0);
  return step(0.62, r) * glint * (smoothstep(0.0011 + 0.0011 * big, 0.0003, d) * (0.4 + 0.6 * big) + big * 0.16 * exp(-d * 260.0));
}
vec3 sky(vec2 p, float wide, float t) {
  vec3 c = mix(dn(vec3(0.085, 0.15, 0.33), vec3(0.955, 0.905, 0.9)), dn(vec3(0.022, 0.035, 0.105), vec3(0.72, 0.815, 0.945)), smoothstep(0.2, 1.0, p.y));
  c += dn(vec3(0.05, 0.045, 0.12), vec3(0.09, 0.075, 0.04)) * smoothstep(0.42, 0.85, cloud(p * 1.7 + 4.0)) ;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float x = p.x / wide;
    float line = 0.47 + 0.11 * k + 0.15 * (noise(vec2(x * 2.1 + t * 0.021 + k * 5.0, t * 0.03 + k)) - 0.5) + 0.05 * sin(x * 6.0 + t * 0.07 + k * 2.0);
    float up = p.y - line;
    float rays = 0.45 + 0.55 * noise(vec2(x * (26.0 + 9.0 * k) + t * 0.12, k * 4.0 + t * 0.06));
    float lit = smoothstep(-0.018, 0.03, up) * exp(-max(up, 0.0) * (5.6 - 0.8 * k)) * rays * smoothstep(0.0, 0.62, noise(vec2(x * 2.4 - t * 0.017 + k * 3.0, 9.0 + k)));
    // (it hides the blue behind it: orange light on it would be grey)
    vec3 by = c * (1.0 - 0.75 * lit * much) + mix(aura(vec3(0.06, 0.5, 0.4), one, 0.92), aura(vec3(0.27, 0.13, 0.5), two, 0.9), smoothstep(0.0, 0.3, up)) * lit * (0.82 + 0.22 * much);
    // (by day, veils of colour in the morning haze)
    vec3 haze = mix(aura(vec3(0.66, 0.92, 0.86), one, 0.5), aura(vec3(0.85, 0.78, 0.96), two, 0.5), smoothstep(0.0, 0.3, up));
    c = mix(by, mix(c, haze, min(1.0, lit * 0.93)), day);
  }
  return c;
}
vec3 scene(vec2 p, float wide, float t, float px) {
  float shore = 0.17;
  bool lake = p.y < shore;
  vec2 q = lake ? vec2(p.x + 0.006 * sin(p.y * 190.0 + t * 0.8) * (shore - p.y) * 9.0, 2.0 * shore - p.y) : p;
  vec3 c = sky(q, wide, t);
  if (!lake) c += (stars(p, 26.0, t) + 0.8 * stars(p + 5.0, 47.0, t)) * vec3(0.8, 0.88, 1.0) * (1.0 - day);
  // now and then a star falls
  float turn = floor(t / 9.0), fall = fract(t / 9.0) * 9.0;
  vec2 from = vec2(wide * (0.15 + 0.7 * hash(vec2(turn, 31.0))), 0.8 + 0.16 * hash(vec2(turn, 33.0)));
  vec2 dir = normalize(vec2(hash(vec2(turn, 35.0)) < 0.5 ? -1.0 : 1.0, -0.42));
  vec2 v = q - from - dir * fall * 0.62;
  float back = -dot(v, dir);
  float trail = smoothstep(0.0016, 0.0, abs(dot(v, vec2(-dir.y, dir.x)))) * smoothstep(0.17, 0.0, back) * step(0.0, back) * smoothstep(0.9, 0.35, fall);
  c += vec3(0.8, 0.88, 1.0) * trail * (lake ? 0.4 : 0.9) * (1.0 - day);
  float far = shore + 0.05 + 0.17 * ridge(p.x * 1.9, 2.0), near = shore + 0.015 + 0.13 * ridge(p.x * 2.9 + 4.0, 8.0);
  c = mix(c, dn(vec3(0.045, 0.085, 0.19), vec3(0.7, 0.775, 0.885)), smoothstep(px, -px, q.y - far));
  c = mix(c, dn(vec3(0.016, 0.03, 0.078), vec3(0.575, 0.665, 0.81)), smoothstep(px, -px, q.y - near));
  if (lake) c = c * mix(0.68, 0.965, day) + vec3(0.006, 0.016, 0.04);
  c += vec3(0.03, 0.06, 0.1) * exp(-abs(p.y - shore) * 60.0);
  return c;
}`,
  // ridge behind ridge of pines, mist between them, the sun low behind, and fireflies
  forest: `
float pines(vec2 p, float n, float tall, float foot, float seed) {
  float d = 1.0;
  float i = floor(p.x * n);
  for (float k = -2.0; k <= 2.0; k++) {
    float at = i + k;
    float r = hash(vec2(at, seed));
    float x = (at + 0.5 + 0.55 * (hash(vec2(at, seed + 2.0)) - 0.5)) / n;
    float high = tall * (0.5 + 0.7 * r);
    float ground = foot + tall * 1.1 * (ridge(x * 1.6, seed) - 0.5);
    float v = (ground + high - p.y) / high;
    float step1 = fract(v * (6.0 + 3.0 * r));
    float half1 = high * 0.21 * (0.15 + 0.85 * v) * (0.5 + 0.5 * step1) * step(0.0, v);
    d = min(d, v > 0.0 ? abs(p.x - x) - half1 - 0.0008 : 1.0);
  }
  return min(d, p.y - foot - tall * 1.1 * (ridge(p.x * 1.6, seed) - 0.5) - tall * 0.12);
}
vec3 scene(vec2 p, float wide, float t, float px) {
  vec2 sun = vec2(wide * 0.7, 0.72);
  float near = length((p - sun) * vec2(0.75, 1.0));
  vec3 c = mix(dn(vec3(0.21, 0.35, 0.26), vec3(0.955, 0.965, 0.89)), dn(vec3(0.1, 0.22, 0.165), vec3(0.82, 0.905, 0.865)), smoothstep(0.35, 1.0, p.y));
  c += aura(dn(vec3(0.24, 0.17, 0.045), vec3(0.07, 0.03, -0.09)), one, 0.75 - 0.5 * day) * exp(-near * 3.1);
  vec3 mist = aura(dn(vec3(0.2, 0.34, 0.25), vec3(0.93, 0.955, 0.9)), two, 0.28 - 0.18 * day) + aura(dn(vec3(0.13, 0.095, 0.02), vec3(0.04, 0.02, -0.05)), one, 0.75 - 0.5 * day) * exp(-near * 2.2);
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float foot = 0.58 - 0.145 * k;
    float d = pines(p + vec2(k * 3.3 + t * 0.0012 * k, 0.0), 26.0 - 4.4 * k, 0.1 + 0.055 * k, foot, k * 11.0 + 1.0);
    vec3 tree = mix(dn(vec3(0.125, 0.25, 0.185), vec3(0.79, 0.88, 0.82)), dn(vec3(0.012, 0.045, 0.03), vec3(0.5, 0.66, 0.55)), pow(k / 4.0, 0.72));
    float low = smoothstep(foot + 0.06, foot - 0.17, p.y);
    float drift = cloud(vec2(p.x * 1.7 - t * 0.016 * (1.0 + 0.4 * k), p.y * 4.5 + k * 3.0));
    tree = mix(tree, mist * (1.0 - 0.13 * k), low * smoothstep(0.24, 0.72, drift) * (0.78 - 0.13 * k));
    c = mix(c, tree, smoothstep(px, -px, d));
  }
  // the sun's shafts, through it all
  vec2 v = p - sun;
  float a = atan(v.x, -v.y);
  float shaft = smoothstep(0.48, 0.9, noise(vec2(a * 9.0 + t * 0.02, 3.0)) * 0.7 + 0.3 * noise(vec2(a * 23.0 - t * 0.03, 8.0)) + 0.1) * exp(-length(v) * 1.35) * smoothstep(0.03, 0.34, length(v)) * smoothstep(1.4, 0.3, abs(a));
  c += aura(dn(vec3(0.2, 0.15, 0.05), vec3(0.17, 0.13, 0.05)), one, 0.75) * shaft * 0.84;
  for (int i = 0; i < 14; i++) {
    float k = float(i);
    vec2 at = vec2(wide * fract(hash(vec2(k, 1.0)) + 0.025 * sin(t * 0.21 + k)), 0.05 + 0.36 * hash(vec2(k, 5.0)) + 0.025 * sin(t * 0.33 + k * 2.1));
    float on = pow(0.5 + 0.5 * sin(t * (0.5 + 0.5 * hash(vec2(k, 9.0))) + k * 7.0), 3.0);
    float d = length(p - at);
    c += aura(vec3(0.95, 0.72, 0.22), one, 0.6) * on * (1.0 - 0.75 * day) * (0.75 * smoothstep(0.0028, 0.0012, d) + 0.11 * exp(-d * 95.0));
  }
  return c;
}`,
  // the sun going into the sea, long clouds over it
  sunset: `
vec3 sky(vec2 p, vec2 sun, float t) {
  float y = p.y;
  vec3 c = mix(dn(vec3(0.5, 0.185, 0.155), vec3(1.0, 0.86, 0.74)), dn(vec3(0.37, 0.115, 0.205), vec3(0.985, 0.8, 0.765)), smoothstep(0.3, 0.5, y));
  c = mix(c, aura(dn(vec3(0.235, 0.085, 0.25), vec3(0.92, 0.8, 0.88)), two, 0.5 - 0.3 * day), smoothstep(0.44, 0.72, y));
  c = mix(c, aura(dn(vec3(0.09, 0.045, 0.165), vec3(0.79, 0.81, 0.93)), two, 0.35 - 0.2 * day), smoothstep(0.66, 1.05, y));
  float d = length(p - sun);
  c += aura(dn(vec3(0.2, 0.09, 0.0), vec3(0.08, 0.05, 0.0)), one, 0.75) * exp(-d * 4.6);
  float streak = cloud(vec2(p.x * 1.15 - t * 0.008, y * 7.5 + 0.35 * sin(p.x * 1.4)));
  float bank = smoothstep(0.5, 0.74, streak) * smoothstep(0.35, 0.5, y) * (1.0 - 0.6 * smoothstep(0.75, 1.0, y));
  float under = smoothstep(0.5, 0.74, cloud(vec2(p.x * 1.15 - t * 0.008, (y - 0.014) * 7.5 + 0.35 * sin(p.x * 1.4)))) ;
  c = mix(c, dn(vec3(0.2, 0.07, 0.17), vec3(0.95, 0.73, 0.75)), bank * 0.66);
  c += aura(dn(vec3(0.27, 0.095, 0.035), vec3(0.12, 0.1, 0.06)), one, 0.75) * max(0.0, bank - under) * exp(-d * 0.9) * 1.5;
  return c;
}
vec3 scene(vec2 p, float wide, float t, float px) {
  float sea = 0.3;
  vec2 sun = vec2(wide * 0.66, 0.355);
  vec3 c;
  if (p.y > sea) {
    c = sky(p, sun, t);
    float d = length(p - sun);
    float slit = smoothstep(0.35, 0.65, sin((p.y - 0.31) * 150.0) * 0.5 + 0.5 + (p.y - 0.352) * 14.0);
    c = mix(c, mix(dn(vec3(0.86, 0.36, 0.2), vec3(1.0, 0.66, 0.5)), dn(vec3(0.95, 0.56, 0.3), vec3(1.0, 0.8, 0.56)), smoothstep(0.28, 0.46, p.y)), smoothstep(0.104 + px, 0.104 - px, d) * mix(1.0, slit, step(p.y, 0.4)));
    // birds, on their way home
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      float s = 0.0085 + 0.004 * hash(vec2(k, 41.0));
      vec2 at = vec2(mod(wide * 0.3 + 0.031 * k + 0.02 * hash(vec2(k, 43.0)) + t * 0.0065, wide + 0.3) - 0.1, 0.6 + 0.012 * abs(k - 3.0) + 0.014 * hash(vec2(k, 45.0)) + 0.005 * sin(t * 0.5 + k));
      vec2 q = (p - at) / s;
      float wing = abs(q.x);
      float lift = (0.45 + 0.4 * sin(t * (3.1 + hash(vec2(k, 47.0))) + k * 2.0)) * wing * (1.35 - wing);
      c = mix(c, dn(vec3(0.1, 0.035, 0.1), vec3(0.6, 0.42, 0.52)), smoothstep(0.15 + px / s, 0.05, abs(q.y - lift) + 0.09 * wing) * step(wing, 1.0));
    }
    float land = sea + 0.055 * ridge(p.x * 2.2, 3.0) * smoothstep(wide * 0.5, 0.0, p.x) * 1.6;
    c = mix(c, dn(vec3(0.13, 0.05, 0.13), vec3(0.8, 0.63, 0.71)), smoothstep(px, -px, p.y - land));
  } else {
    float deep = (sea - p.y) / sea;
    float w = noise(vec2(p.x * (9.0 - 5.0 * deep), 4.0 / (deep + 0.09) + t * 0.28));
    vec2 q = vec2(p.x + (w - 0.5) * 0.06 * (0.3 + deep), sea + (sea - p.y) * 1.25 + (w - 0.5) * 0.05);
    c = sky(q, sun, t) * mix(mix(0.8, 0.42, deep), mix(0.985, 0.87, deep), day) + vec3(0.012, 0.0, 0.03);
    float path = exp(-pow((p.x - sun.x) / (0.05 + 0.22 * deep), 2.0));
    float glit = smoothstep(0.56, 0.8, noise(vec2(p.x * (30.0 - 14.0 * deep) + t * 0.1, 11.0 / (deep + 0.07) + t * 0.5)));
    c += aura(dn(vec3(0.62, 0.27, 0.1), vec3(0.24, 0.2, 0.14)), one, 0.5) * path * glit * (1.0 - 0.45 * deep) * 0.86;
  }
  return c;
}`,
  // a dark room, light through the blinds, smoke in it
  noir: `
vec3 scene(vec2 p, float wide, float t, float px) {
  // a neon sign outside the window: the only colour there is, and the album's
  float sign1 = 0.84 + 0.05 * sin(t * 0.21);
  float c = 0.045 + 0.03 * smoothstep(1.3, 0.1, length(p - vec2(wide * 0.62, 0.6)));
  // the window's light, thrown slantwise on the wall
  vec2 w = vec2(p.x - wide * 0.4 + p.y * 0.34, p.y + p.x * 0.115 - 0.1);
  float pane = smoothstep(0.0, 0.035, w.x) * smoothstep(wide * 0.52, wide * 0.52 - 0.06, w.x) * smoothstep(0.1, 0.14, w.y) * smoothstep(1.06, 1.0, w.y);
  pane *= 1.0 - smoothstep(0.02, 0.006, abs(w.x - wide * 0.26)) ;
  float soft = 0.1 + 0.16 * smoothstep(0.0, wide * 0.5, w.x);
  float slat = smoothstep(0.5 - soft, 0.5 + soft, abs(fract(w.y * 15.0 + 0.012 * sin(t * 0.23)) - 0.5) * 2.0);
  float smoke = cloud(vec2(p.x * 1.5 + t * 0.018, p.y * 1.9 - t * 0.034) + 0.9 * cloud(p * 2.0 + vec2(-t * 0.02, t * 0.012)));
  float lit = pane * slat * (0.8 + 0.2 * w.y) * 0.95;
  c += lit * (0.185 + 0.1 * smoothstep(0.35, 0.75, smoke));
  // its beams in the smoke
  float beam = smoothstep(0.2, 0.0, abs(fract((p.y - p.x * 0.21) * 9.0) - 0.5) - 0.12) * smoothstep(wide, wide * 0.3, p.x) * smoothstep(0.0, 0.5, p.y);
  c += smoothstep(0.4, 0.78, smoke) * (0.075 + 0.045 * beam);
  // the skirting, and the floor's shine
  float floor1 = smoothstep(px, -px, p.y - 0.085);
  c = mix(c, 0.022 + 0.05 * lit + 0.02 * smoothstep(0.0, 0.085, p.y), floor1);
  c += 0.05 * smoothstep(2.0 * px, 0.0, abs(p.y - 0.087));
  c *= 1.0 - 0.45 * smoothstep(0.45, 1.05, length((p / vec2(wide, 1.0) - 0.5) * vec2(1.0, 1.1)));
  // (by day a white wall, the sun on it)
  c = mix(c, min(0.985, 0.8 + 0.55 * c), day);
  float far = exp(-2.3 * length((p - vec2(wide * 0.98, 0.62)) * vec2(0.8, 1.0)));
  vec3 grey = vec3(c, c, c * 1.03);
  return aura(grey + 0.05 * far * sign1 * much, one, 0.8 * sign1 * clamp(1.25 * far + 0.35 * lit, 0.0, 1.0));
}`,
  // sheets of paper cut into hills, one before the other, a sun of paper behind them
  paper: `
float edge(float x, float k, float t) { return 0.075 * sin(x * (1.5 + 0.35 * k) + k * 2.3 + 0.1 * sin(t * 0.06 + k)) + 0.034 * sin(x * (3.7 + 0.3 * k) + k * 4.1 + t * 0.012 * (k + 1.0)); }
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.115, 0.12, 0.225), vec3(0.965, 0.915, 0.82)), dn(vec3(0.075, 0.08, 0.165), vec3(0.985, 0.955, 0.895)), p.y);
  vec2 sun = vec2(wide * 0.72, 0.7);
  for (int i = 0; i < 3; i++) {
    float r = 0.34 - 0.085 * float(i);
    float d = length(p - sun) - r - 0.0015 * float(i);
    float shade = smoothstep(0.045, -0.02, length(p - sun - vec2(0.008, -0.014)) - r);
    vec3 ring = mix(dn(vec3(0.13, 0.135, 0.25), vec3(0.962, 0.895, 0.78)), i == 2 ? aura(dn(vec3(0.4, 0.375, 0.35), vec3(0.93, 0.7, 0.54)), one, 0.45) : aura(dn(vec3(0.175, 0.175, 0.3), vec3(0.95, 0.835, 0.69)), one, 0.25), float(i) * 0.5);
    c *= 1.0 - dn(vec3(0.42), vec3(0.05, 0.095, 0.13)) * shade;
    c = mix(c, ring, smoothstep(px, -px, d));
  }
  // clouds of white paper, on their way over
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 at = vec2(mod(wide * (0.12 + 0.4 * k) + t * (0.004 + 0.0016 * k), wide + 0.6) - 0.3, 0.86 - 0.11 * mod(k * 2.0, 3.0));
    float s = 0.1 - 0.018 * k;
    vec2 q = (p - at) / s, u = (p - at - vec2(0.006, -0.011)) / s;
    float d = max(min(min(length(q - vec2(-0.75, 0.0)) - 0.42, length(q - vec2(0.0, 0.2)) - 0.66), length(q - vec2(0.85, 0.02)) - 0.46), -0.28 - q.y);
    float e = max(min(min(length(u - vec2(-0.75, 0.0)) - 0.42, length(u - vec2(0.0, 0.2)) - 0.66), length(u - vec2(0.85, 0.02)) - 0.46), -0.28 - u.y);
    c *= 1.0 - dn(vec3(0.4), vec3(0.06, 0.1, 0.13)) * smoothstep(0.2, -0.05, e);
    c = mix(c, dn(vec3(0.2, 0.205, 0.335), vec3(0.995, 0.975, 0.935)), smoothstep(px / s, -px / s, d));
  }
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float top = 0.5 - 0.105 * k + edge(p.x + k * 1.7, k, t);
    float d = p.y - top;
    float thrown = p.y - 0.012 - (0.5 - 0.105 * k + edge(p.x - 0.01 + k * 1.7, k, t));
    c *= 1.0 - dn(vec3(0.55), vec3(0.1, 0.17, 0.225)) * smoothstep(0.045, -0.012, thrown);
    vec3 sheet = i == 0 ? dn(vec3(0.15, 0.155, 0.285), vec3(0.955, 0.875, 0.75)) : i == 1 ? dn(vec3(0.13, 0.13, 0.25), vec3(0.935, 0.815, 0.66)) : i == 2 ? dn(vec3(0.108, 0.108, 0.215), vec3(0.915, 0.75, 0.6)) : i == 3 ? dn(vec3(0.086, 0.086, 0.18), vec3(0.885, 0.69, 0.545)) : dn(vec3(0.066, 0.066, 0.145), vec3(0.86, 0.64, 0.5));
    sheet = aura(sheet, i == 1 || i == 3 ? two : one, i < 2 ? 0.12 : 0.26);
    sheet *= 0.975 + 0.05 * noise(p * 5.0 + k * 9.0);
    // (the cut edge, catching the light)
    sheet += 0.05 * smoothstep(-0.0045, 0.0, d);
    c = mix(c, sheet, smoothstep(px, -px, d));
  }
  return c;
}`,
  // a branch in flower over a soft pink sky, its petals coming down
  blossom: `
float petal(vec2 q, float r) { q.y += r * 0.2; float a = abs(q.x) / r; return length(vec2(q.x * 1.25, q.y * (1.0 - 0.25 * a))) - r * (0.8 - 0.16 * smoothstep(0.35, 0.0, a) * step(0.0, q.y)); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec4 flower(vec2 q, float r, float seed) {
  float d = length(q);
  if (d > r * 1.2) return vec4(0.0);
  float a = atan(q.x, q.y) + seed;
  float five = 6.28318 / 5.0;
  float n = mod(a + five * 0.5, five) - five * 0.5;
  float rim = r * (0.36 + 0.64 * sqrt(max(0.0, cos(n * 2.2))) - 0.12 * smoothstep(0.13, 0.0, abs(n)));
  vec3 c = mix(vec3(0.9, 0.44, 0.6), vec3(1.0, 0.8, 0.87), smoothstep(0.1, 0.85, d / r));
  // (each petal cupped: darker where it goes under the next, a lit rim)
  c -= vec3(0.05, 0.13, 0.09) * smoothstep(0.3, 0.62, abs(n)) * smoothstep(1.05, 0.35, d / r);
  c += vec3(0.0, 0.12, 0.08) * smoothstep(r * 0.16, 0.0, rim - d);
  c -= vec3(0.02, 0.06, 0.04) * smoothstep(0.05, 0.0, abs(abs(n) - 0.17)) * smoothstep(0.9, 0.4, d / r);
  float dots = smoothstep(0.3, 0.12, abs(sin(a * 6.0))) * smoothstep(0.08, 0.02, abs(d / r - 0.36));
  c = mix(c, vec3(0.86, 0.5, 0.36), dots * 0.8);
  c = mix(c, vec3(0.8, 0.36, 0.5), smoothstep(0.14, 0.08, d / r));
  return vec4(c, smoothstep(0.0015, -0.0015, d - rim));
}
float way(float x) { return 0.93 - 0.3 * x + 0.1 * x * x + 0.022 * sin(x * 9.0) + 0.01 * sin(x * 21.0); }
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.2, 0.085, 0.16), vec3(0.955, 0.79, 0.865)), dn(vec3(0.085, 0.045, 0.115), vec3(0.995, 0.925, 0.94)), smoothstep(0.0, 0.9, p.y + 0.12 * (cloud(p * 1.4 + t * 0.01) - 0.5)));
  c = mix(c, dn(vec3(0.13, 0.085, 0.24), vec3(0.9, 0.82, 0.965)), 0.6 * smoothstep(1.0, 0.0, length((p - vec2(wide, 0.05)) * vec2(0.62, 1.0))));
  // trees in flower far behind, out of focus
  for (int i = 0; i < 16; i++) {
    float k = float(i);
    vec2 at = vec2(wide * hash(vec2(k, 2.0)), 0.02 + 0.5 * hash(vec2(k, 4.0))) + 0.012 * vec2(sin(t * 0.11 + k), cos(t * 0.09 + k));
    float r = 0.045 + 0.085 * hash(vec2(k, 6.0));
    float d = length(p - at);
    c = mix(c, mix(aura(dn(vec3(0.4, 0.17, 0.28), vec3(0.975, 0.71, 0.81)), mod(k, 2.0) < 0.5 ? one : two, 0.4), dn(vec3(0.42, 0.27, 0.38), vec3(1.0, 0.95, 0.97)), hash(vec2(k, 8.0))), 0.33 * smoothstep(r, r - 0.012, d) * (0.75 + 0.25 * smoothstep(r - 0.02, r, d)));
  }
  // the branch, in from the right, and its flowers
  vec2 b = vec2(wide - p.x, p.y);
  b.y += 0.006 * sin(t * 0.32) * b.x;
  float reach = 1.02;
  float thick = 0.0125 * (1.0 - 0.8 * b.x / reach);
  float bark = max(abs(b.y - way(b.x)) - thick * (0.85 + 0.3 * noise(b * 40.0)), b.x - reach);
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float x0 = 0.14 + 0.19 * k;
    float up = mod(k, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 q = b - vec2(x0, way(x0));
    float along = q.x;
    float bend = up * (0.95 * along - 1.1 * along * along);
    float len = 0.17 - 0.015 * k;
    bark = min(bark, max(max(abs(q.y - bend) - 0.0052 * (1.0 - 0.75 * along / len), along - len), -along));
  }
  c = mix(c, mix(dn(vec3(0.075, 0.035, 0.065), vec3(0.5, 0.34, 0.38)), dn(vec3(0.13, 0.07, 0.1), vec3(0.62, 0.45, 0.47)), noise(b * vec2(20.0, 90.0))), smoothstep(px, -px, bark));
  for (int i = 0; i < 26; i++) {
    float k = float(i);
    float x = 0.03 + 1.0 * k / 26.0;
    float off = (hash(vec2(k, 3.0)) - 0.5);
    float side = mod(k, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 at = vec2(x, way(x) + side * 0.062 * hash(vec2(k, 13.0)) + 0.03 * off);
    float r = 0.024 + 0.026 * hash(vec2(k, 17.0));
    vec4 f = flower(turned(b - at, 0.05 * sin(t * 0.4 + k)), r * 1.01, k * 1.7);
    c = mix(c, c * vec3(0.9, 0.82, 0.86), 0.5 * smoothstep(r * 1.2, r * 0.3, length(b - at - vec2(0.004, -0.008))));
    c = mix(c, f.rgb * dn(vec3(0.6, 0.47, 0.6), vec3(1.0)), f.a);
  }
  // petals on the air
  for (int i = 0; i < 18; i++) {
    float k = float(i);
    float s = 0.6 + 0.8 * hash(vec2(k, 21.0));
    float down = fract(hash(vec2(k, 23.0)) - t * 0.011 * s);
    vec2 at = vec2(wide * 1.1 * fract(hash(vec2(k, 25.0)) - t * 0.006 * s) + 0.03 * sin(t * 0.4 * s + k), 1.1 * down - 0.05);
    vec2 q = turned(p - at, k + t * 0.25 * s);
    q.y /= 0.55 + 0.45 * abs(sin(t * 0.35 * s + k * 2.0));
    float r = 0.0125 * s + 0.003;
    float d = petal(q, r);
    c = mix(c, dn(vec3(0.62, 0.5, 0.6), vec3(1.0)) * mix(aura(vec3(0.95, 0.6, 0.72), one, 0.4), vec3(1.0, 0.85, 0.9), smoothstep(-r, r, q.y)), 0.92 * smoothstep(px, -px, d));
  }
  return c;
}`,
  // the stars and nothing else: the Milky Way across them, a chart's thin lines; by day the chart itself, ink on pale paper
  starlight: `
vec2 star(vec2 i) { return i + 0.5 + 0.72 * (vec2(hash(i + 3.1), hash(i + 7.7)) - 0.5); }
float field(vec2 p, float n, float t, float seed) {
  vec2 g = p * n, i = floor(g);
  float r = hash(i + seed);
  float big = pow(hash(i + seed + 1.3), 9.0);
  float d = length(g - star(i + seed) + seed) / n;
  float glint = 0.7 + 0.3 * sin(t * (0.5 + 1.8 * r) + r * 40.0);
  return step(0.42, r) * glint * (smoothstep(0.0009 + 0.0013 * big, 0.0002, d) * (0.35 + 0.65 * big) + big * 0.14 * exp(-d * 230.0));
}
float line1(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a, w = p - a;
  float k = dot(w, v) / dot(v, v);
  // (it stops short of the stars it joins)
  return length(w - v * clamp(k, 0.1, 0.9));
}
vec3 scene(vec2 p, float wide, float t, float px) {
  // the sky turns, slowly
  vec2 pole = vec2(wide * 0.62, 0.74);
  float turn = t * 0.0016, cs = cos(turn), sn = sin(turn);
  vec2 v = p - pole;
  vec2 q = vec2(cs * v.x - sn * v.y, sn * v.x + cs * v.y) + 9.0;
  vec3 c = mix(dn(vec3(0.05, 0.058, 0.115), vec3(0.915, 0.92, 0.965)), dn(vec3(0.018, 0.02, 0.05), vec3(0.965, 0.96, 0.985)), smoothstep(0.0, 1.0, p.y));
  float across = dot(q - 9.0, vec2(0.5, 0.866)) + 0.13 + 0.09 * (cloud(q * 1.3) - 0.5);
  float band = exp(-across * across * 16.0);
  float dust = cloud(q * 3.1 + 5.0);
  float milk = band * (0.35 + 0.9 * smoothstep(0.32, 0.75, dust));
  vec3 hue = mix(aura(dn(vec3(0.15, 0.15, 0.27), vec3(0.8, 0.8, 0.95)), one, 0.7), aura(dn(vec3(0.21, 0.13, 0.25), vec3(0.93, 0.82, 0.93)), two, 0.7), smoothstep(0.35, 0.65, noise(q * 1.7)));
  c = mix(c + hue * milk * (1.0 - 0.55 * band * smoothstep(0.5, 0.72, cloud(q * 2.3 + 11.0))), mix(c, hue, 0.75 * milk), day);
  float s = field(q, 21.0, t, 0.0) + field(q, 38.0, t, 17.0) + (0.55 + 0.8 * band) * field(q, 74.0, t, 31.0) + band * 0.8 * field(q, 120.0, t, 53.0);
  c += (dn(vec3(0.9, 0.93, 1.0), vec3(-0.5, -0.47, -0.36))) * s;
  // a few of them joined into figures
  vec2 g = q * 4.6, i = floor(g);
  float joined = 1.0, node = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 at = i + vec2(float(x), float(y));
    vec2 a = star(at);
    if (hash(at + 11.0) > 0.52) joined = min(joined, line1(g, a, star(at + vec2(1.0, 0.0))));
    if (hash(at + 23.0) > 0.62) joined = min(joined, line1(g, a, star(at + vec2(0.0, 1.0))));
    node = min(node, length(g - a));
  }
  float where1 = smoothstep(0.45, 0.62, noise(q * 1.25 + 2.0));
  c += dn(vec3(0.3, 0.34, 0.46), vec3(-0.27, -0.25, -0.17)) * where1 * (0.5 * smoothstep(1.4, 0.4, joined / (4.6 * px)) + 1.0 * smoothstep(0.02, 0.008, node));
  // the chart's rings, round the pole
  float far = length(v);
  float ring = min(abs(fract(far * 3.4) - 0.5) / 3.4, 1.0);
  c += dn(vec3(0.026, 0.03, 0.05), vec3(-0.075, -0.07, -0.05)) * smoothstep(1.5 * px, 0.4 * px, ring);
  return c;
}`,
  // no more than the light in such a place: dark walls, a few low lamps out of sight, the smoke going through them
  jazz: `
vec3 lamp(vec2 p, vec2 at, float r, vec3 hue) {
  vec2 d = (p - at) * vec2(1.0, 1.25);
  return hue * exp(-dot(d, d) / (r * r));
}
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.082, 0.046, 0.034), vec3(0.9, 0.825, 0.72)), dn(vec3(0.05, 0.022, 0.026), vec3(0.955, 0.915, 0.85)), smoothstep(0.0, 1.0, p.y));
  float smoke = cloud(vec2(p.x * 1.5 - t * 0.02, p.y * 2.2 - t * 0.03) + 1.1 * cloud(p * 1.3 + vec2(t * 0.012, 5.0)));
  vec3 amber = aura(dn(vec3(0.34, 0.175, 0.055), vec3(0.09, 0.055, -0.01)), one, 0.6);
  vec3 wine = aura(dn(vec3(0.24, 0.045, 0.06), vec3(0.05, -0.05, -0.05)), two, 0.55);
  vec3 low = lamp(p, vec2(wide * (0.16 + 0.03 * sin(t * 0.06)), 0.98), 0.5, amber);
  low += lamp(p, vec2(wide * (0.72 + 0.04 * cos(t * 0.05)), 1.05), 0.62, amber) * 0.9;
  low += lamp(p, vec2(wide * (0.98 - 0.04 * sin(t * 0.045)), 0.12), 0.55, wine);
  low += lamp(p, vec2(wide * (0.36 + 0.05 * sin(t * 0.04 + 2.0)), -0.08), 0.5, wine) * 0.9;
  return c + low * (0.45 + 0.95 * smoothstep(0.25, 0.75, smoke));
}`,
};

/** a scene as the card paints it: the room's own colour over it, as much as the text needs (0 for the still one, which nibify.css veils) */
export const sceneCode = (theme: Painted): string => `
precision highp float;
uniform vec2 size;
uniform float t;
uniform vec3 room;
uniform float veil;
${BRUSHES}
${SCENES[theme]}
void main() {
  vec3 c = mix(scene(gl_FragCoord.xy / size.y, size.x / size.y, t, 1.0 / size.y), room, veil);
  // (a grain too fine to see, or its long soft slopes show their steps)
  c += (hash(gl_FragCoord.xy * 0.37) - 0.5) / 130.0;
  gl_FragColor = vec4(c, 1.0);
}`;
/** the moment the still one is of, and the live one sets off from */
export const SCENE_T = 20;

const painted = new Map<string, Promise<string | null>>();
/** one after the other: each has a card of its own for as long as it's painted */
let line: Promise<unknown> = Promise.resolve();
/** how many in an album's light are kept (the last ones) */
const LIT = 6;
/** A theme's scene, its light version or its dark, as a picture `wide` wide (a data: URL), in an album's light where one's given; kept. Null where it can't
 *  be painted (in an album's light: nor by the processor, which would have to for each). */
export function sceneOf(theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null = null): Promise<string | null> {
  const key = `${theme} ${scheme} ${wide}x${high}${aura ? ` ${JSON.stringify(aura)}` : ''}`;
  let made = painted.get(key);
  if (!made) {
    made = line.then(() => paint(theme, scheme, wide, high, aura)).catch(() => null);
    line = made;
    painted.set(key, made);
    const lit = [...painted.keys()].filter((k) => k.includes('{'));
    if (lit.length > LIT) painted.delete(lit[0]!);
    void made.then((url) => url || painted.delete(key));
  }
  return made;
}
async function paint(theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null): Promise<string | null> {
  const canvas = document.createElement('canvas');
  let gl = cardOf(canvas, true);
  // (no card to speak of: smaller, which the processor has done in half a second)
  const less = gl ? 1 : Math.min(1, 1200 / wide);
  if (!aura) gl ??= cardOf(canvas, false);
  if (!gl) return null;
  Object.assign(canvas, { width: Math.round(wide * less), height: Math.round(high * less) });
  try {
    const shader = await shaderOf(gl, sceneCode(theme));
    if (!shader) return null;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(shader.program);
    gl.uniform2f(shader.place('size'), canvas.width, canvas.height);
    gl.uniform1f(shader.place('t'), SCENE_T);
    gl.uniform1f(shader.place('day'), scheme === 'light' ? 1 : 0);
    if (aura) {
      gl.uniform3f(shader.place('one'), ...aura.one);
      gl.uniform3f(shader.place('two'), ...aura.two);
      gl.uniform1f(shader.place('much'), aura.much);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return await packed(canvas, 0.92);
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
