// Settings → Colours → Live background: the playing cover, blurred, dancing behind the window and behind full screen: two soft-edged pieces of the very picture
// the room is painted with (nibify.css --nib-cover, veiled as the room is, so its text reads on them too), drifting,
// turning and swelling past each other over the still one, each its own way, for as long as music plays. The picture is
// blurred already, once, small; here the graphics card only moves two pictures it has, 20 steps a second (as slow and soft
// as this, more can't be seen), and only in the one place you see. Paused with the music, and still where the computer
// asks for less motion.
import { settings } from './settings.svelte';

const STEPS_A_SECOND = 20;
/** how long each takes to come back to where it began, seconds: never both at once, so it isn't seen to repeat */
const ROUNDS = [44, 61];
/** points its way is drawn through */
const POINTS = 48;

/** One's way round, back to where it began: how far (in its own sizes), how large, and one whole turn */
export function wayOf(i: number): Keyframe[] {
  const side = i ? -1 : 1;
  return Array.from({ length: POINTS + 1 }, (_, k) => {
    const t = (k / POINTS) * 2 * Math.PI;
    const x = side * (44 * Math.cos(t) + 14 * Math.cos(3 * t + 1));
    const y = side * (24 * Math.sin(2 * t) + 10 * Math.sin(3 * t));
    const size = 1.15 + 0.22 * Math.sin(2 * t + i * 2);
    return { transform: `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) rotate(${((side * k * 360) / POINTS).toFixed(1)}deg) scale(${size.toFixed(3)})` };
  });
}

/** those there now; the last to come is the one that's seen (full screen lies over the window) */
const floors: Animation[][] = [];
let music = false;
let gone = 0;
let since = 0;
const clock = () => gone + (music ? performance.now() - since : 0);
const still = () => !settings.coverMoves || matchMedia('(prefers-reduced-motion: reduce)').matches;

function each(): void {
  const moving = music && !still();
  floors.forEach((moves, i) => {
    for (const m of moves) {
      // (one that waited goes on from where the seen one is)
      if (moving && i === floors.length - 1) {
        if (m.playState === 'running') continue;
        m.currentTime = clock();
        m.play();
      } else m.pause();
    }
  });
}

function fill(floor: HTMLElement): Animation[] {
  floor.setAttribute('aria-hidden', 'true');
  return ROUNDS.map((s, i) => {
    const piece = floor.appendChild(document.createElement('i'));
    const move = piece.animate(wayOf(i), { duration: s * 1000, iterations: Infinity, easing: `steps(${s * STEPS_A_SECOND})` });
    move.pause();
    move.currentTime = clock();
    return move;
  });
}

/** The two pieces, in `floor` (nibify.css .nib-dance); what it returns stops them. */
export function dance(floor: HTMLElement): () => void {
  const moves = fill(floor);
  floors.push(moves);
  each();
  return () => {
    const i = floors.indexOf(moves);
    if (i >= 0) floors.splice(i, 1);
    for (const m of moves) m.cancel();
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

/** Them as they stand now, still, in the colours `from` has set itself: for the last record's room, on its way off. */
export function danceWas(into: HTMLElement, from: HTMLElement): void {
  if (!from.dataset.nibDance) return;
  const floor = into.appendChild(document.createElement('div'));
  floor.className = 'nib-dance';
  for (const k of ['--nib-cover', '--nib-room', '--nib-veil']) {
    const v = from.style.getPropertyValue(k);
    if (v) floor.style.setProperty(k, v);
  }
  fill(floor);
}
