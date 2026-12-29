// Settings → Colours → Live background: the playing cover, blurred, dancing behind the window and behind full screen: two soft-edged pieces of the very picture
// the room is painted with (nibify.css --nib-cover, veiled as the room is, so its text reads on them too), drifting,
// turning and swelling past each other over the still one, each its own way, for as long as music plays: as fast as the song
// is, and swelling on every other of its beats, more the faster it is (Spotify tells a song's tempo, not when its first beat
// falls, so it keeps the song's time without striking with it). The picture is
// blurred already, once, small; here the graphics card only moves two pictures it has, 30 steps a second (as soft
// as this, more can't be seen), and only in the one place you see. Paused with the music, and still where the computer
// asks for less motion.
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
export function swellOf(i: number, bpm: number): Keyframe[] {
  const up = (1 + 0.05 + 0.12 * Math.min(1, Math.max(0, (bpm - 60) / 110))).toFixed(3);
  // (`scale` of its own: its way round has the transform)
  return i ? [{ scale: '1.01' }, { scale: '1', offset: 0.5 }, { scale: up, offset: 0.62 }, { scale: '1.01' }] : [{ scale: '1' }, { scale: up, offset: 0.12 }, { scale: '1' }];
}

/** those there now; the last to come is the one that's seen (full screen lies over the window) */
const floors: Animation[][] = [];
let music = false;
let gone = 0;
let since = 0;
let tempo = BPM;
const rate = () => tempo / BPM;
const clock = () => gone + (music ? (performance.now() - since) * rate() : 0);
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
  return ROUNDS.flatMap((s, i) => {
    const piece = floor.appendChild(document.createElement('i'));
    const move = piece.animate(wayOf(i), { duration: s * 1000, iterations: Infinity, easing: `steps(${s * STEPS_A_SECOND})` });
    const swell = piece.animate(swellOf(i, tempo), { duration: SWELL_MS, iterations: Infinity, easing: `steps(${Math.round((SWELL_MS / 1000) * STEPS_A_SECOND)})` });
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

/** The song's tempo, or null: not known. */
export function danceAt(bpm: number | null): void {
  const to = Math.min(200, Math.max(55, bpm ?? BPM));
  if (to === tempo) return;
  gone = clock();
  since = performance.now();
  tempo = to;
  // (each goes on from where it is, faster or slower)
  for (const moves of floors) {
    moves.forEach((m, i) => {
      m.playbackRate = rate();
      if (i % 2) (m.effect as KeyframeEffect | null)?.setKeyframes?.(swellOf(i >> 1, to));
    });
  }
}

/** for the Report */
export const danceReport = (): string => `${settings.coverMoves ? 'on' : 'off'}, at ${Math.round(tempo)} beats a minute${still() && settings.coverMoves ? ', still: the computer asks for less motion' : ''}`;

/** Them as they stand now, still, in the colours `from` has set itself: for the last record's room, on its way off. */
export function danceWas(into: HTMLElement, from: HTMLElement): void {
  if (!from.dataset.nibDance) return;
  const floor = into.appendChild(document.createElement('div'));
  floor.className = 'nib-dance';
  for (const k of ['--nib-cover', '--nib-room', '--nib-veil', '--nib-dance-veil']) {
    const v = from.style.getPropertyValue(k);
    if (v) floor.style.setProperty(k, v);
  }
  fill(floor);
}
