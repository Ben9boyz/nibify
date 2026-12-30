// The light behind each theme (lib/themes.ts): northern light, shade under leaves, an evening's colours, a wash of watercolour…
// No pictures of things: what a theme is, its interface says (theme/skins.css). Starlight alone has its stars. Each painted by
// the graphics card from a few lines of GLSL: once as the room's still background, and
// 30 times a second where Live background is on (lib/live.ts). No light in it is brighter (in a light one: darker) than the
// room's text can lie on, but for specks: `shows` in themes.ts says how far each goes, test/scenes.test.ts what it's made of.
import type { Aura } from './aura';
import { packed } from './grade';
import { cardOf, drawn, shaderOf } from './shade';
import type { Painted } from './themes';

/** what they're all painted with. p: 0,0 at the bottom left, 1 high, `wide` wide */
export const BRUSHES = `
// 0 in the dark version, 1 in the light one; and what a thing is in each
uniform float day;
vec3 dn(vec3 night, vec3 light) { return mix(night, light, day); }
uniform vec3 one;
uniform vec3 two;
uniform float much;
// how far the pointer has it lean, a few pixels at most (0 in the still one)
uniform vec2 lean;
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
  // the northern lights by themselves: tall curtains in the playing album's colours, going slowly over a night that's all but black
  midnight: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.03, 0.041, 0.043), vec3(0.915, 0.925, 0.915)), dn(vec3(0.012, 0.015, 0.019), vec3(0.83, 0.865, 0.86)), smoothstep(0.0, 1.0, p.y));
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    // (each hangs and sways: what's higher on it is moved less)
    float x = p.x / wide + 0.16 * (noise(vec2(p.y * 1.6 - t * 0.03, k * 7.0 + t * 0.025)) - 0.5);
    float line = 0.12 + 0.25 * k + 0.4 * (noise(vec2(x * 1.9 + t * 0.028 + k * 5.0, t * 0.022 + k)) - 0.5) + 0.05 * sin(x * 7.0 - t * 0.06 + k * 2.0);
    float up = p.y - line;
    float rays = 0.4 + 0.36 * noise(vec2(x * 15.0 - t * 0.09, k * 4.0 + t * 0.05)) + 0.24 * noise(vec2(x * 47.0 + t * 0.13, k * 9.0 + up * 1.4));
    float lit = smoothstep(-0.02, 0.045, up) * exp(-max(up, 0.0) * (3.7 - 0.5 * k)) * rays * smoothstep(0.02, 0.6, noise(vec2(x * 2.1 - t * 0.024 + k * 3.0, 9.0 + k)));
    float high = smoothstep(0.02, 0.4, up);
    vec3 by = c + mix(aura(vec3(0.05, 0.47, 0.33), one, 0.96), aura(vec3(0.3, 0.12, 0.36), two, 0.96), high) * lit * (1.5 - 0.25 * k);
    // (by day, veils of colour in the morning haze)
    vec3 haze = mix(aura(vec3(0.68, 0.92, 0.84), one, 0.55), aura(vec3(0.88, 0.8, 0.93), two, 0.55), high);
    c = mix(by, mix(c, haze, min(1.0, lit * 1.15)), day);
  }
  return c;
}`,
  // green shade, the light coming down through leaves that are never seen
  forest: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.03, 0.085, 0.058), vec3(0.8, 0.88, 0.815)), dn(vec3(0.105, 0.225, 0.155), vec3(0.93, 0.955, 0.875)), smoothstep(-0.1, 1.1, p.y + 0.25 * (cloud(p * 0.9 + 2.0) - 0.5)));
  // (two layers of gaps, going over each other as the leaves would)
  vec2 q = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34);
  float leaves = noise(q * vec2(3.4, 2.0) + vec2(t * 0.03, 0.0)) * 0.6 + noise(q * vec2(6.1, 3.6) - vec2(t * 0.022, 7.0)) * 0.4;
  float gaps = smoothstep(0.4, 0.85, leaves);
  float from = exp(-length((p - vec2(wide * 0.74, 1.05)) * vec2(0.62, 0.8)) * 1.25);
  c += aura(dn(vec3(0.27, 0.225, 0.07), vec3(0.075, 0.055, -0.045)), one, 0.55 - 0.3 * day) * gaps * (0.25 + 1.2 * from);
  c += aura(dn(vec3(0.05, 0.13, 0.08), vec3(0.03, 0.02, -0.02)), two, 0.5) * smoothstep(0.4, 0.8, cloud(p * 1.4 - vec2(t * 0.009, 3.0)));
  return c;
}`,
  // the evening's colours by themselves, in long soft bands
  sunset: `
vec3 scene(vec2 p, float wide, float t, float px) {
  float y = p.y + 0.1 * sin(p.x * 1.1 + t * 0.035) + 0.16 * (cloud(vec2(p.x * 0.7 - t * 0.012, p.y * 1.6)) - 0.5);
  vec3 c = mix(aura(dn(vec3(0.5, 0.2, 0.13), vec3(1.0, 0.85, 0.72)), one, 0.3 - 0.1 * day), dn(vec3(0.42, 0.125, 0.19), vec3(0.985, 0.8, 0.765)), smoothstep(0.0, 0.32, y));
  c = mix(c, aura(dn(vec3(0.255, 0.085, 0.25), vec3(0.93, 0.79, 0.87)), two, 0.5 - 0.3 * day), smoothstep(0.24, 0.62, y));
  c = mix(c, dn(vec3(0.085, 0.045, 0.16), vec3(0.8, 0.81, 0.93)), smoothstep(0.52, 1.05, y));
  // (where it's warmest, moving along the foot)
  c += aura(dn(vec3(0.13, 0.06, 0.0), vec3(0.05, 0.04, 0.0)), one, 0.7) * exp(-length((p - vec2(wide * (0.6 + 0.12 * sin(t * 0.03)), 0.0)) * vec2(0.8, 1.6)) * 2.2);
  return c;
}`,
  // black, and one long light across it with smoke going through
  noir: `
vec3 scene(vec2 p, float wide, float t, float px) {
  float smoke = cloud(vec2(p.x * 1.2 + t * 0.016, p.y * 1.7 - t * 0.028) + 0.9 * cloud(p * 1.7 + vec2(-t * 0.018, t * 0.011)));
  float across = p.y - 0.62 + 0.34 * (p.x / wide - 0.5) + 0.02 * sin(t * 0.05);
  float beam = exp(-across * across * 9.0) * smoothstep(-0.1, 0.9, p.x / wide);
  float c = 0.028 + 0.035 * p.y + beam * (0.05 + 0.22 * smoothstep(0.3, 0.75, smoke)) + 0.045 * smoothstep(0.42, 0.8, smoke);
  c = mix(c, min(0.985, 0.84 + 0.55 * c), day);
  vec3 grey = vec3(c, c, c * 1.03);
  return aura(grey, one, 0.2 * beam);
}`,
  // a sheet of watercolour paper, washed with a little of the album's colours, the water still finding its way
  paper: `
float wash(vec2 p, vec2 at, float r, float t, float seed) {
  vec2 w = p + 0.2 * (vec2(cloud(p * 2.2 + seed + t * 0.008), cloud(p * 2.2 - seed - t * 0.007)) - 0.5);
  float d = length((w - at) * vec2(0.72, 1.0)) - r;
  // (it dries darker at its edge)
  return smoothstep(0.05, -0.16, d) * 0.62 + 0.38 * smoothstep(0.035, 0.0, abs(d + 0.012)) * smoothstep(0.3, 0.6, cloud(p * 3.0 + seed));
}
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.085, 0.09, 0.178), vec3(0.955, 0.915, 0.835)), dn(vec3(0.115, 0.12, 0.225), vec3(0.985, 0.96, 0.905)), p.y);
  float a = wash(p, vec2(wide * (0.86 + 0.02 * sin(t * 0.03)), 0.86), 0.4, t, 3.0);
  float b = wash(p, vec2(wide * (0.1 - 0.02 * sin(t * 0.027)), 0.08), 0.36, t, 9.0);
  float d = wash(p, vec2(wide * 0.42, 1.04 + 0.02 * sin(t * 0.04)), 0.22, t, 17.0);
  c = mix(c, aura(dn(vec3(0.27, 0.22, 0.29), vec3(0.945, 0.78, 0.66)), one, 0.6), a * dn(vec3(0.62), vec3(0.6)).x);
  c = mix(c, aura(dn(vec3(0.16, 0.2, 0.33), vec3(0.8, 0.84, 0.82)), two, 0.55), b * 0.6);
  c = mix(c, aura(dn(vec3(0.2, 0.19, 0.31), vec3(0.95, 0.86, 0.68)), two, 0.4), d * 0.55);
  // the tooth of the sheet
  return c * (0.985 + 0.03 * noise(p * 230.0));
}`,
  // pink light through something thin, out of focus
  blossom: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.19, 0.08, 0.15), vec3(0.96, 0.82, 0.88)), dn(vec3(0.09, 0.048, 0.12), vec3(0.995, 0.935, 0.95)), smoothstep(0.0, 1.0, p.y + 0.3 * (cloud(p * 1.1 + t * 0.01) - 0.5)));
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    vec2 at = vec2(wide * (0.08 + 0.23 * k + 0.05 * sin(t * 0.031 + k * 2.4)), 0.5 + 0.48 * sin(k * 2.7 + t * 0.022));
    vec3 hue = mod(k, 2.0) < 0.5 ? aura(dn(vec3(0.34, 0.125, 0.225), vec3(0.985, 0.74, 0.83)), one, 0.55 - 0.28 * day) : aura(dn(vec3(0.19, 0.11, 0.31), vec3(0.89, 0.81, 0.97)), two, 0.5 - 0.25 * day);
    vec2 v = (p - at) * vec2(0.8, 1.0);
    c = mix(c, hue, 0.62 * exp(-dot(v, v) * (7.0 + 2.0 * k)));
  }
  return c;
}`,
  // light coming down through water, broad and slow
  tide: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.014, 0.075, 0.105), vec3(0.72, 0.855, 0.87)), dn(vec3(0.035, 0.22, 0.255), vec3(0.91, 0.965, 0.955)), smoothstep(-0.1, 1.05, p.y + 0.22 * (cloud(p * 0.8 + vec2(t * 0.012, 0.0)) - 0.5)));
  // (two swells through each other: bright where their crests meet)
  vec2 q = p * vec2(1.1, 2.3) + 0.55 * vec2(noise(p * 1.5 + t * 0.03), noise(p * 1.5 + 9.0 - t * 0.026));
  float a = 1.0 - abs(2.0 * noise(q * 1.7 + vec2(t * 0.045, 0.0)) - 1.0);
  float b = 1.0 - abs(2.0 * noise(q * 2.3 - vec2(t * 0.036, 4.0)) - 1.0);
  float crest = pow(a * b, 3.0) * smoothstep(0.0, 0.9, p.y);
  c += aura(dn(vec3(0.05, 0.22, 0.22), vec3(0.085, 0.045, 0.045)), one, 0.6 - 0.3 * day) * crest;
  float deep = smoothstep(0.35, 0.8, cloud(p * vec2(0.8, 1.3) + vec2(-t * 0.014, 3.0)));
  c = mix(c, aura(dn(vec3(0.035, 0.14, 0.24), vec3(0.72, 0.86, 0.9)), two, 0.65 - 0.3 * day), 0.5 * deep);
  return c;
}`,
  // a street's lights in the wet, drawn out long and out of focus
  rain: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(dn(vec3(0.05, 0.045, 0.085), vec3(0.79, 0.815, 0.86)), dn(vec3(0.028, 0.026, 0.05), vec3(0.93, 0.94, 0.96)), smoothstep(0.0, 1.0, p.y));
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    // (the wet has each waver sideways a little, more the further down)
    float wet = 0.07 * (noise(vec2(p.y * 5.0 + t * 0.12, k * 3.0)) - 0.5) + 0.02 * (noise(vec2(p.y * 15.0 + t * 0.2, k * 5.0)) - 0.5);
    float x = p.x - wide * (0.06 + 0.18 * k + 0.03 * sin(t * 0.021 + k * 1.9)) + wet;
    float broad = 0.13 + 0.11 * hash(vec2(k, 2.0));
    float top = 0.62 + 0.3 * hash(vec2(k, 5.0));
    float lit = exp(-x * x / (broad * broad)) * smoothstep(top + 0.2, top - 0.6, p.y) * (0.55 + 0.45 * noise(vec2(p.y * 5.0 + t * 0.09, k * 8.0)));
    vec3 hue = mod(k, 2.0) < 0.5 ? aura(dn(vec3(0.33, 0.09, 0.27), vec3(0.95, 0.78, 0.88)), one, 0.75 - 0.35 * day) : aura(dn(vec3(0.05, 0.22, 0.32), vec3(0.74, 0.86, 0.94)), two, 0.75 - 0.35 * day);
    c = mix(c + hue * lit * 0.72, mix(c, hue, 0.55 * lit), day);
  }
  return c;
}`,
  // one slope behind another, each in the shade of the next, the wind moving their edges
  dune: `
vec3 scene(vec2 p, float wide, float t, float px) {
  vec3 c = mix(aura(dn(vec3(0.33, 0.165, 0.12), vec3(0.985, 0.88, 0.755)), one, 0.35 - 0.1 * day), dn(vec3(0.13, 0.085, 0.13), vec3(0.985, 0.94, 0.87)), smoothstep(0.5, 1.05, p.y));
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float x = p.x * (0.75 + 0.16 * k) + k * 3.7 + t * (0.004 + 0.002 * k);
    float edge = 0.84 - 0.2 * k + 0.2 * (ridge(x * 0.8, k * 4.0) - 0.5) + 0.1 * sin(x * 1.3 + k);
    float under = edge - p.y;
    vec3 lit = aura(dn(vec3(0.34, 0.185, 0.115), vec3(0.965, 0.815, 0.655)), one, 0.4 - 0.24 * day);
    vec3 shade = aura(dn(vec3(0.115, 0.062, 0.062), vec3(0.895, 0.7, 0.535)), two, 0.35 - 0.22 * day);
    vec3 slope = mix(lit, shade, smoothstep(0.0, 0.42, under + 0.1 * (cloud(p * vec2(1.2, 2.6) + k * 5.0) - 0.5)));
    c = mix(c, slope, smoothstep(-0.004, 0.014 + 0.012 * k, under) * (0.72 - 0.04 * k));
  }
  return c;
}`,
  // the stars and nothing else: the Milky Way across them, a chart's thin lines; by day the chart itself, ink on pale paper
  starlight: `
vec2 star(vec2 i) { return i + 0.5 + 0.72 * (vec2(hash(i + 3.1), hash(i + 7.7)) - 0.5); }
// (each star as sharp as the screen is: its edge is one pixel, however large the window)
float field(vec2 p, float n, float t, float seed, float px) {
  vec2 g = p * n, i = floor(g);
  float r = hash(i + seed);
  float big = pow(hash(i + seed + 1.3), 9.0);
  vec2 to = abs(g - star(i + seed) + seed) / n;
  float d = length(to);
  float core = max(0.62 * px, 0.0004 + 0.0011 * big);
  // (the largest have rays, as through a lens)
  float rays = smoothstep(0.7, 0.95, big) * (exp(-to.x / (0.6 * px) - to.y * 190.0) + exp(-to.y / (0.6 * px) - to.x * 190.0));
  float glint = 0.7 + 0.3 * sin(t * (0.3 + 0.8 * r) + r * 40.0);
  return step(0.6, r) * glint * (smoothstep(core + 0.5 * px, core - 0.5 * px, d) * (0.3 + 0.7 * big) + 0.45 * rays + big * 0.12 * exp(-d * 260.0));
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
  // (the near stars lean more than the far ones)
  vec2 near = q + lean, far1 = q + 0.35 * lean;
  // (the whole sky in the album's colours: one low down, the other high up)
  float sky = 0.95 - 0.8 * day;
  vec3 c = mix(aura(dn(vec3(0.16, 0.175, 0.31), vec3(0.88, 0.885, 0.95)), one, sky), aura(dn(vec3(0.07, 0.078, 0.17), vec3(0.94, 0.935, 0.975)), two, sky), smoothstep(-0.05, 0.95, p.y + 0.22 * (cloud(q * 0.9 + t * 0.004) - 0.5)));
  float across = dot(q - 9.0, vec2(0.5, 0.866)) + 0.13 + 0.09 * (cloud(q * 1.3) - 0.5);
  float band = exp(-across * across * 16.0);
  float dust = cloud(q * 3.1 + 5.0);
  float milk = band * (0.35 + 0.9 * smoothstep(0.32, 0.75, dust));
  vec3 hue = mix(aura(dn(vec3(0.17, 0.17, 0.3), vec3(0.8, 0.8, 0.95)), one, 0.95 - 0.62 * day), aura(dn(vec3(0.23, 0.15, 0.27), vec3(0.93, 0.82, 0.93)), two, 0.95 - 0.62 * day), smoothstep(0.35, 0.65, noise(q * 1.7)));
  c = mix(c + hue * milk * (1.0 - 0.55 * band * smoothstep(0.5, 0.72, cloud(q * 2.3 + 11.0))), mix(c, hue, 0.75 * milk), day);
  float s = field(near, 21.0, t, 0.0, px) + field(q + 0.6 * lean, 38.0, t, 17.0, px) + (0.3 + 0.8 * band) * field(far1, 74.0, t, 31.0, px) + band * 0.6 * field(far1, 120.0, t, 53.0, px);
  c += (dn(vec3(0.9, 0.93, 1.0), vec3(-0.5, -0.47, -0.36))) * s;
  // a few of them joined into figures
  vec2 g = near * 4.6, i = floor(g);
  float fine = max(px, 0.0008);
  float joined = 1.0, node = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 at = i + vec2(float(x), float(y));
    vec2 a = star(at);
    if (hash(at + 11.0) > 0.56) joined = min(joined, line1(g, a, star(at + vec2(1.0, 0.0))));
    if (hash(at + 23.0) > 0.66) joined = min(joined, line1(g, a, star(at + vec2(0.0, 1.0))));
    node = min(node, length(g - a));
  }
  float where1 = smoothstep(0.47, 0.6, noise(q * 1.25 + 2.0));
  c += dn(vec3(0.5, 0.53, 0.6), vec3(-0.42, -0.4, -0.3)) * where1 * (0.62 * smoothstep(1.25, 0.45, joined / (4.6 * fine)) + 0.1 * exp(-joined * 60.0) + 1.4 * smoothstep(0.011 + 2.3 * px, 0.011 - 2.3 * px, node) + 0.3 * exp(-node * 34.0));
  // the chart's rings, round the pole
  float far = length(v);
  float ring = min(abs(fract(far * 3.4) - 0.5) / 3.4, 1.0);
  c += dn(vec3(0.026, 0.03, 0.05), vec3(-0.075, -0.07, -0.05)) * smoothstep(1.2 * fine, 0.4 * fine, ring);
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
/** the same, the ones that are done */
const ready = new Map<string, string>();
const keyOf = (theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null) => `${theme} ${scheme} ${wide}x${high}${aura ? ` ${JSON.stringify(aura)}` : ''}`;
/** One that has been painted already (`sceneOf`), there at once; null when it hasn't. */
export const sceneReady = (theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null): string | null => ready.get(keyOf(theme, scheme, wide, high, aura)) ?? null;
/** one after the other: each has a card of its own for as long as it's painted */
let line: Promise<unknown> = Promise.resolve();
/** how many in an album's light are kept (the last ones) */
const LIT = 6;
/** A theme's scene, its light version or its dark, as a picture `wide` wide (a data: URL), in an album's light where one's given; kept. Null where it can't
 *  be painted (in an album's light: nor by the processor, which would have to for each). */
export function sceneOf(theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null = null): Promise<string | null> {
  const key = keyOf(theme, scheme, wide, high, aura);
  let made = painted.get(key);
  if (!made) {
    made = line.then(() => paint(theme, scheme, wide, high, aura)).catch(() => null);
    line = made;
    painted.set(key, made);
    const lit = [...painted.keys()].filter((k) => k.includes('{'));
    if (lit.length > LIT) {
      painted.delete(lit[0]!);
      ready.delete(lit[0]!);
    }
    const mine = made;
    void made.then((url) => {
      if (painted.get(key) !== mine) return;
      if (url) ready.set(key, url);
      else painted.delete(key);
    });
  }
  return made;
}
async function paint(theme: Painted, scheme: 'light' | 'dark', wide: number, high: number, aura: Aura | null): Promise<string | null> {
  const canvas = document.createElement('canvas');
  let gl = cardOf(canvas, true, true);
  // (no card to speak of: smaller, which the processor has done in half a second)
  const less = gl ? 1 : Math.min(1, 1200 / wide);
  if (!aura) gl ??= cardOf(canvas, false, true);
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
    await drawn(gl);
    return await packed(canvas, 0.92);
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
