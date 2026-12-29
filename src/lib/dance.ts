// Settings → Colours → Live background: the playing cover moving behind the window and behind full screen, for as long as music
// plays: as fast as the song is, with a swell on each beat, more the faster it is (Spotify tells a song's tempo, not when its
// first beat falls, so it keeps the song's time without striking with it). Drawn by the graphics card (lib/live.ts) 30 times a
// second, and only in the one place you see; it comes to rest softly as the music pauses. Where the card can't, two soft-edged
// pieces of the very picture the room is painted with (nibify.css --nib-cover, veiled as the room is) drift, turn and swell past
// each other instead. Still where the computer asks for less motion.
import { timed } from './lag';
import { painter, type Beat, type Painter, type Scene } from './live';
import { SCENE_T } from './scenes';
import { settings } from './settings.svelte';

const STEPS_A_SECOND = 30;
/** the tempo all these times are for, and a song's whose own isn't known */
const BPM = 110;
/** how long each takes to come back to where it began, seconds: never both at once, so it isn't seen to repeat */
const ROUNDS = [25, 34];
/** two beats: one swells on the first, the other on the second */
const SWELL_MS = (2 * 60_000) / BPM;
/** points its way is drawn through */
const POINTS = 48;

/** One's way round, back to where it began: how far (in its own sizes), how large, and one whole turn */
export function wayOf(i: number): Keyframe[] {
  const side = i ? -1 : 1;
  return Array.from({ length: POINTS + 1 }, (_, k) => {
    const t = (k / POINTS) * 2 * Math.PI;
    const x = side * (50 * Math.cos(t) + 16 * Math.cos(3 * t + 1));
    const y = side * (27 * Math.sin(2 * t) + 11 * Math.sin(3 * t));
    const size = 1.12 + 0.3 * Math.sin(2 * t + i * 2);
    return { transform: `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) rotate(${((side * k * 360) / POINTS).toFixed(1)}deg) scale(${size.toFixed(3)})` };
  });
}

/** One's swell, quick up and slow down again, as a drum is struck: 5% for the slowest songs, 17% for the fastest */
export function swellOf(i: number, bpm: number, pulse = 1): Keyframe[] {
  const up = (1 + pulse * (0.05 + 0.12 * Math.min(1, Math.max(0, (bpm - 60) / 110)))).toFixed(3);
  // (`scale` of its own: its way round has the transform)
  return i ? [{ scale: '1.01' }, { scale: '1', offset: 0.5 }, { scale: up, offset: 0.62 }, { scale: '1.01' }] : [{ scale: '1' }, { scale: up, offset: 0.12 }, { scale: '1' }];
}

interface Floor {
  el: HTMLElement;
  moves: Animation[];
  paint: Painter | null;
}
/** those there now; the last to come is the one that's seen (full screen lies over the window) */
const floors: Floor[] = [];
/** what the live picture is of, and whether the card can draw it at all */
let scene: Scene | null = null;
let cant = false;
let music = false;
let gone = 0;
let since = 0;
let tempo = BPM;
const pulse = () => scene?.pulse ?? 1;
const rate = () => tempo / BPM;
const clock = () => gone + (music ? (performance.now() - since) * rate() : 0);
const still = () => !settings.coverMoves || matchMedia('(prefers-reduced-motion: reduce)').matches;

function each(): void {
  const moving = music && !still();
  floors.forEach(({ moves, paint }, i) => {
    for (const m of moves) {
      // (one that waited goes on from where the seen one is)
      if (moving && i === floors.length - 1 && !paint?.ready()) {
        if (m.playState === 'running') continue;
        m.currentTime = clock();
        m.play();
      } else m.pause();
    }
  });
  run();
}

/** the live picture's own time: seconds at BPM's pace, and how far under way it is (it sets off and comes to rest softly) */
let time = SCENE_T;
let way = 0;
let frame = 0;
let then = 0;
const EASE_S = 0.7;
const beatNow = (): Beat => {
  const beats = (time * BPM) / 60;
  const since = beats % 1;
  const strong = 0.35 + 0.65 * Math.min(1, Math.max(0, (tempo - 60) / 100));
  return { t: time, since, going: way > 0, beat: way * strong * Math.min(1, since / 0.09) * Math.exp(-3.2 * Math.max(0, since - 0.09)) };
};
const step = timed('live background', (now: number): boolean => {
  const top = floors.at(-1)?.paint;
  const to = scene && top && music && !still() ? 1 : 0;
  const gap = Math.min(0.1, (now - then) / 1000);
  then = now;
  way += (to - way) * (1 - Math.exp(-gap / EASE_S));
  if (!to && way < 0.01) way = 0;
  time += gap * rate() * way;
  // (the search page has the still one behind it)
  if (top?.ready() && !(floors.length === 1 && document.documentElement.dataset.nibDance === 'search')) top.draw(beatNow());
  return !!to || way > 0;
});
function tick(now: number): void {
  frame = 0;
  if (now - then < 1000 / STEPS_A_SECOND - 3 || step(now)) frame = requestAnimationFrame(tick);
}
function run(): void {
  if (frame || !floors.at(-1)?.paint || (!way && (!music || still()))) return;
  then = performance.now();
  frame = requestAnimationFrame(tick);
}

/** Has a floor drawn by the card, once the card has the picture; and not any more when there's none to draw. */
function live(floor: Floor): void {
  if (!scene || cant) {
    floor.paint?.stop();
    floor.paint = null;
    delete floor.el.dataset.live;
    return;
  }
  const paint = (floor.paint ??= painter(floor.el, () => {
    // (the card gave up: the pieces take over)
    cant = true;
    floors.forEach(live);
    each();
  }));
  if (!paint) return void (cant = true);
  void paint.show(scene).then(() => {
    if (floor.paint !== paint || !paint.ready()) return;
    paint.draw(beatNow());
    floor.el.dataset.live = '';
    each();
  });
}
/** What the live picture is of, in which room. Null: nothing's to move. */
export function danceOf(to: Scene | null): void {
  if (JSON.stringify(to) === JSON.stringify(scene)) return;
  const was = pulse();
  scene = to;
  if (pulse() !== was) for (const { moves } of floors) moves.forEach((m, i) => i % 2 && (m.effect as KeyframeEffect | null)?.setKeyframes?.(swellOf(i >> 1, tempo, pulse())));
  floors.forEach(live);
  each();
}

function fill(floor: HTMLElement): Animation[] {
  floor.setAttribute('aria-hidden', 'true');
  return ROUNDS.flatMap((s, i) => {
    const piece = floor.appendChild(document.createElement('i'));
    const move = piece.animate(wayOf(i), { duration: s * 1000, iterations: Infinity, easing: `steps(${s * STEPS_A_SECOND})` });
    const swell = piece.animate(swellOf(i, tempo, pulse()), { duration: SWELL_MS, iterations: Infinity, easing: `steps(${Math.round((SWELL_MS / 1000) * STEPS_A_SECOND)})` });
    for (const m of [move, swell]) {
      m.pause();
      m.playbackRate = rate();
      m.currentTime = clock();
    }
    return [move, swell];
  });
}

/** The two pieces, in `floor` (nibify.css .nib-dance); what it returns stops them. */
export function dance(floor: HTMLElement): () => void {
  const mine: Floor = { el: floor, moves: fill(floor), paint: null };
  floors.push(mine);
  live(mine);
  each();
  return () => {
    const i = floors.indexOf(mine);
    if (i >= 0) floors.splice(i, 1);
    for (const m of mine.moves) m.cancel();
    mine.paint?.stop();
    mine.paint = null;
    each();
  };
}

/** They move while music plays. */
export function danceTo(playing: boolean): void {
  if (playing !== music) {
    gone = clock();
    music = playing;
    since = performance.now();
  }
  each();
}

/** The song's tempo, or null: not known. */
export function danceAt(bpm: number | null): void {
  const to = Math.min(200, Math.max(55, bpm ?? BPM));
  if (to === tempo) return;
  gone = clock();
  since = performance.now();
  tempo = to;
  // (each goes on from where it is, faster or slower)
  for (const { moves } of floors) {
    moves.forEach((m, i) => {
      m.playbackRate = rate();
      if (i % 2) (m.effect as KeyframeEffect | null)?.setKeyframes?.(swellOf(i >> 1, to, pulse()));
    });
  }
}

/** for the Report */
export const danceReport = (): string => `${settings.coverMoves ? 'on' : 'off'}, at ${Math.round(tempo)} beats a minute${still() && settings.coverMoves ? ', still: the computer asks for less motion' : ''}${floors.at(-1)?.paint?.ready() ? ', drawn by the graphics card' : cant ? ', the graphics card can’t draw it' : ''}`;

/** Them as they stand now, still, in the colours `from` has set itself: for the last record's room, on its way off. */
export function danceWas(into: HTMLElement, from: HTMLElement): void {
  if (!from.dataset.nibDance) return;
  const paint = floors.at(-1)?.paint;
  if (paint?.ready()) {
    // (drawn again first: a card's picture can only be copied in the same breath)
    paint.draw(beatNow());
    const { width, height } = paint.canvas;
    const copy = Object.assign(document.createElement('canvas'), { width, height, className: 'nib-live-was' });
    copy.getContext('2d', { willReadFrequently: true })?.drawImage(paint.canvas, 0, 0);
    into.appendChild(copy);
    return;
  }
  const floor = into.appendChild(document.createElement('div'));
  floor.className = 'nib-dance';
  for (const k of ['--nib-cover', '--nib-room', '--nib-veil', '--nib-dance-veil']) {
    const v = from.style.getPropertyValue(k);
    if (v) floor.style.setProperty(k, v);
  }
  fill(floor);
}
