// Settings → Colours → Live background: the playing cover flowing round behind the window and behind full screen, for as long as
// music plays, as fast as the song is (Spotify tells a song's tempo). It never strikes, swells or lights up with the beat: it only
// flows, the more the faster the song. Drawn by the graphics card (lib/live.ts) 30 times a second, and only in the one place you
// see; it comes to rest softly as the music pauses. Where the card can't, two soft-edged pieces of the very picture the room is
// painted with (nibify.css --nib-cover, veiled as the room is) drift and turn round each other instead. Still where the
// computer asks for less motion.
import { timed } from './lag';
import { glassDrawn, glassSpots } from './liquid';
import { liveWhere, painter, type Moment, type Painter, type Scene } from './live';
import { SCENE_T } from './scenes';
import { liveNow } from './settings.svelte';

const STEPS_A_SECOND = 30;
/** how wide the last record's live picture is kept while it fades */
const WAS_WIDE = 960;
/** …and the one it leaves behind on its way to full screen or back */
const COPY_WIDE = 1600;
/** the tempo all these times are for, and a song's whose own isn't known */
const BPM = 110;
/** how long each takes to come back to where it began, seconds: never both at once, so it isn't seen to repeat */
const ROUNDS = [25, 34];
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
/** how much it moves, as Settings has it: 0 a quarter as fast as nibify has it (50), 100 four times */
let strength = 50;
/** (more than the tempo itself does, or a fast song and a slow one looked the same) */
// (never faster than FASTEST: past that it would flicker, not flow)
const FASTEST = 4;
const rate = () => Math.min(FASTEST, (tempo / BPM) ** 1.5 * 4 ** (strength / 50 - 1));
/** the cover's own stream goes no faster than this: at four times as fast half the window was another colour a second later */
const STREAM = 1.8;
const pace = () => (scene?.theme ? rate() : Math.min(STREAM, rate()));
const clock = () => gone + (music ? (performance.now() - since) * rate() : 0);
const still = () => !liveNow() || matchMedia('(prefers-reduced-motion: reduce)').matches;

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
/** where the pointer is, and where the sky has got to on its way there: so slowly that it's hardly seen */
const LEAN_S = 1.6;
let pointer: [number, number] = [0, 0];
let lean: [number, number] = [0, 0];
const point = (e: PointerEvent) => (pointer = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]);
// (the panes are the window's: full screen has none)
const moment = (): Moment => ({ t: time, going: way > 0, lean, strength, panes: scene?.glass && floors.length === 1 ? glassSpots() : [] });
/** how long the last pictures took, all together: a card that can't keep up is asked for fewer pixels */
const TIMED = 45;
const SLOW_MS = 52;
let timedOver = 0;
let count = 0;
function keepUp(gap: number, paint: Painter): void {
  timedOver += Math.min(gap, 200);
  if (++count < TIMED) return;
  if (timedOver / count > SLOW_MS) paint.less();
  timedOver = count = 0;
}
const step = timed('live background', (now: number): boolean => {
  const top = floors.at(-1)?.paint;
  // (nor behind a music video)
  const to = scene && top && music && !still() && !document.body.classList.contains('nib-watch') ? 1 : 0;
  if (top && way > 0.9 && !document.hidden) keepUp(now - then, top);
  const gap = Math.min(0.1, (now - then) / 1000);
  then = now;
  way += (to - way) * (1 - Math.exp(-gap / EASE_S));
  if (!to && way < 0.01) way = 0;
  time += gap * pace() * way;
  const k = 1 - Math.exp(-gap / LEAN_S);
  lean = [lean[0] + (pointer[0] - lean[0]) * k, lean[1] + (pointer[1] - lean[1]) * k];
  // (the search page has the still one behind it)
  if (top?.ready() && !(floors.length === 1 && document.documentElement.dataset.nibDance === 'search')) top.draw(moment());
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

/** a floor's own still copy of the live picture, taken away */
const leave = (floor: Floor) => floor.el.querySelector('.nib-live-was')?.remove();
/** The live picture goes on in another floor just where it is, and the one it was in keeps a still copy: made anew for each,
 *  it began over, and the room was seen to change as full screen came and went. */
function handOver(from: Floor, to: Floor): void {
  const { paint } = from;
  if (!paint?.ready() || !('live' in from.el.dataset)) return;
  leave(from);
  from.el.appendChild(copyOf(paint, COPY_WIDE));
  leave(to);
  paint.into(to.el);
  to.el.dataset.live = '';
  to.paint = paint;
  from.paint = null;
}
/** Full screen starts to go: the window has the moving picture again, under it. */
export function danceBack(): void {
  if (floors.length < 2) return;
  const top = floors.pop()!;
  handOver(top, floors.at(-1)!);
  floors.forEach(live);
  each();
}

/** Has a floor drawn by the card, once the card has the picture; and not any more when there's none to draw. */
function live(floor: Floor): void {
  if (!scene || cant) {
    floor.paint?.stop();
    floor.paint = null;
    delete floor.el.dataset.live;
    leave(floor);
    if (floor === floors[0]) glassDrawn(false);
    return;
  }
  // (one is drawn, for whichever is seen: under full screen the window has its last picture)
  if (floor !== floors.at(-1)) return;
  const paint = (floor.paint ??= painter(floor.el, () => {
    // (the card gave up: the pieces take over)
    cant = true;
    floors.forEach(live);
    each();
  }));
  if (!paint) return void (cant = true);
  void paint.show(scene).then(() => {
    if (floor.paint !== paint || !paint.ready()) return;
    paint.draw(moment());
    floor.el.dataset.live = '';
    if (floor === floors[0]) glassDrawn(!!scene?.glass);
    each();
  });
}
/** What the live picture is of, in which room. Null: nothing's to move. */
export function danceOf(to: Scene | null): void {
  if (JSON.stringify(to) === JSON.stringify(scene)) return;
  scene = to;
  // (only the stars lean: nothing listens otherwise)
  if (to?.theme === 'starlight') addEventListener('pointermove', point, { passive: true });
  else removeEventListener('pointermove', point), (pointer = [0, 0]);
  floors.forEach(live);
  each();
}

function fill(floor: HTMLElement): Animation[] {
  floor.setAttribute('aria-hidden', 'true');
  return ROUNDS.map((s, i) => {
    const piece = floor.appendChild(document.createElement('i'));
    const move = piece.animate(wayOf(i), { duration: s * 1000, iterations: Infinity, easing: `steps(${s * STEPS_A_SECOND})` });
    move.pause();
    move.playbackRate = rate();
    move.currentTime = clock();
    return move;
  });
}

/** The two pieces, in `floor` (nibify.css .nib-dance); what it returns stops them. */
export function dance(floor: HTMLElement): () => void {
  const mine: Floor = { el: floor, moves: fill(floor), paint: null };
  const under = floors.at(-1);
  floors.push(mine);
  if (under) handOver(under, mine);
  live(mine);
  each();
  return () => {
    const i = floors.indexOf(mine);
    if (i > 0 && i === floors.length - 1) danceBack();
    else if (i >= 0) floors.splice(i, 1);
    if (!floors.length) glassDrawn(false);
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
  if (to !== tempo) paced(() => (tempo = to));
}
/** How much it moves, 0 to 100 (Settings → Colours). */
export function danceBy(to: number): void {
  if (to !== strength) paced(() => (strength = to));
}
function paced(change: () => void): void {
  gone = clock();
  since = performance.now();
  change();
  // (each goes on from where it is, faster or slower)
  for (const { moves } of floors) for (const m of moves) m.playbackRate = rate();
}

/** for the Report */
export const danceReport = (): string => `${liveNow() ? 'on' : 'off'}, at ${Math.round(tempo)} beats a minute, strength ${strength}${still() && liveNow() ? ', still: the computer asks for less motion' : ''}${floors.at(-1)?.paint?.ready() ? `, drawn by the graphics card ${liveWhere()}` : cant ? ', the graphics card can’t draw it' : ''}`;

function copyOf(paint: Painter, wide: number): HTMLCanvasElement {
  const k = Math.min(1, wide / paint.size[0]);
  const [width, height] = paint.size.map((v) => Math.max(1, Math.round(v * k))) as [number, number];
  const copy = Object.assign(document.createElement('canvas'), { width, height, className: 'nib-live-was' });
  copy.getContext('2d')?.drawImage(paint.canvas, 0, 0, width, height);
  return copy;
}

/** Them as they stand now, still, in the colours `from` has set itself: for the last record's room, on its way off. */
export function danceWas(into: HTMLElement, from: HTMLElement): void {
  if (!from.dataset.nibDance) return;
  const paint = floors.at(-1)?.paint;
  if (paint?.ready()) {
    // (drawn again first: on this thread, a card's picture can only be copied in the same breath)
    paint.draw(moment());
    // (from card to card, and no larger than a fading picture needs: kept where it can be read back, the window stood still
    // until the card had handed all of it over, at every new record)
    into.appendChild(copyOf(paint, WAS_WIDE));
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
