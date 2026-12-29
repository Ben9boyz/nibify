// The sound of a record, over the music (Settings → Turntable → Vinyl sound; off unless it's turned on): the hiss of the
// groove, its dust and ticks (a scratch comes round with every turn), the player's low rumble, and the needle set down as a
// new record starts. All of it is made here. The music itself is as Spotify plays it: Spotify's sound doesn't pass through
// here, so it can't be warmed or worn, and it's never stopped, put off or changed for this.
import { every } from './beat';
import { settings, type VinylSound } from './settings.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';

/** 33⅓ turns a minute */
const TURN_S = 1.8;
/** turns before the dust repeats: too many for the ear to notice */
const TURNS = 7;
/** nothing plays for this long: the sound card is let go */
const REST_MS = 4000;

interface Wear {
  hiss: number;
  rumble: number;
  /** ticks a second, and how loud the loudest */
  ticks: number;
  loud: number;
  /** scratches that come round each turn */
  scratches: number;
}
const WEAR: Record<Exclude<VinylSound, 'off'>, Wear> = {
  soft: { hiss: 0.0035, rumble: 0.012, ticks: 5, loud: 0.09, scratches: 0 },
  worn: { hiss: 0.0075, rumble: 0.02, ticks: 16, loud: 0.2, scratches: 2 },
};

/** One side's worth of groove noise, left and right, that runs on into its own beginning. `random`: 0 to 1. */
export function groove(rate: number, wear: Wear, random: () => number = Math.random): [Float32Array, Float32Array] {
  const n = Math.round(rate * TURN_S * TURNS);
  const sides: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  const white = () => random() * 2 - 1;
  /** a tick: a sharp edge and a very short ring after it, on one side more than the other */
  const tick = (at: number, loud: number, ring: number) => {
    const pan = 0.3 + random() * 0.7;
    const [l, r] = random() < 0.5 ? [1, pan] : [pan, 1];
    const pitch = 0.5 + random() * 0.9;
    const way = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < ring * 6; i++) {
      const v = way * loud * Math.exp(-i / ring) * Math.cos((i / ring) * 2.6 * pitch);
      const k = (at + i) % n;
      sides[0][k]! += v * l;
      sides[1][k]! += v * r;
    }
  };
  for (const side of sides) {
    // hiss, duller than white noise; started a little early, so its end meets its beginning
    let low = 0;
    for (let i = -2000; i < n; i++) {
      low += (white() - low) * 0.42;
      if (i >= 0) side[i] = low * wear.hiss;
    }
  }
  // the rumble (26 to 60 waves a second) is the same on both sides, and comes round with the platter: whole waves, so it runs on
  const waves = [47, 59, 76, 90, 108].map((perTurn) => ({ w: (2 * Math.PI * perTurn * TURNS) / n, from: random() * 7, much: 0.3 + random() * 0.7 }));
  const rumble = (i: number) => {
    let sum = 0;
    for (const { w, from, much } of waves) sum += Math.sin(i * w + from) * much;
    return sum * (wear.rumble / 3) * (0.75 + 0.25 * Math.sin((2 * Math.PI * i * TURNS) / n));
  };
  // (slow as it is, one in 32 is reckoned and the rest lie on the line between them)
  const EACH = 32;
  for (let i = 0, from = rumble(0); i < n; i += EACH) {
    const to = rumble(i + EACH);
    for (let k = 0; k < EACH && i + k < n; k++) {
      const v = from + ((to - from) * k) / EACH;
      sides[0][i + k]! += v;
      sides[1][i + k]! += v;
    }
    from = to;
  }
  // dust: mostly specks, few loud
  for (let k = Math.round(wear.ticks * TURN_S * TURNS); k > 0; k--) tick(Math.floor(random() * n), wear.loud * (0.08 + 0.92 * random() ** 5), rate * (0.00006 + random() * 0.0003));
  // a scratch: at the same place on every turn, not quite as loud each time
  for (let s = 0; s < wear.scratches; s++) {
    const at = random();
    const much = 0.3 + random() * 0.35;
    for (let turn = 0; turn < TURNS; turn++) tick(Math.floor(((turn + at) / TURNS) * n), wear.loud * much * (0.6 + random() * 0.4), rate * 0.0004);
  }
  return sides;
}

/** the needle meeting the record: a soft thump, and the dust it lands in */
export function landing(rate: number, wear: Wear, random: () => number = Math.random): Float32Array {
  const out = new Float32Array(Math.round(rate * 0.7));
  const thump = 0.1 + wear.loud * 0.35;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    out[i] = thump * Math.exp(-t / 0.045) * Math.sin(2 * Math.PI * (72 - 90 * Math.min(t, 0.3)) * t) + (random() * 2 - 1) * wear.hiss * 5 * Math.exp(-t / 0.16);
  }
  for (let k = 0; k < 9; k++) {
    const at = Math.floor(rate * 0.32 * random() ** 1.6);
    const loud = wear.loud * (0.25 + 0.6 * random());
    const ring = rate * (0.0001 + random() * 0.0003);
    for (let i = 0; i < ring * 6 && at + i < out.length; i++) out[at + i]! += loud * Math.exp(-i / ring) * Math.cos((i / ring) * 3);
  }
  return out;
}

/** how loud, beside music at Spotify's volume `v` (a volume slider is no straight line to the ear: this is the usual curve, Spotify's own isn't told) */
export const loudness = (v: number, muted: boolean): number => (muted ? 0 : Math.max(0, Math.min(1, v)) ** 3);

let context: AudioContext | null = null;
let out: GainNode | null = null;
let turning: { source: AudioBufferSourceNode; wear: VinylSound } | null = null;
let resting: ReturnType<typeof setTimeout> | undefined;

function sound(): AudioContext | null {
  if (!context && typeof AudioContext === 'function') {
    context = new AudioContext({ latencyHint: 'playback' });
    out = context.createGain();
    out.gain.value = 0;
    out.connect(context.destination);
  }
  return context;
}

function buffer(ctx: AudioContext, sides: Float32Array[]): AudioBuffer {
  const b = ctx.createBuffer(sides.length, sides[0]!.length, ctx.sampleRate);
  sides.forEach((s, i) => b.getChannelData(i).set(s));
  return b;
}

/** The groove's noise at `level` (0 stops it, softly), the needle set down first if `lands`. */
function play(wear: Exclude<VinylSound, 'off'>, level: number, lands: boolean): void {
  const ctx = level > 0 ? sound() : context;
  if (!ctx || !out) return;
  clearTimeout(resting);
  const t = ctx.currentTime;
  out.gain.cancelScheduledValues(t);
  out.gain.setTargetAtTime(level, t, level > out.gain.value ? 0.12 : 0.08);
  if (level <= 0) {
    resting = setTimeout(() => {
      turning?.source.stop();
      turning = null;
      void ctx.suspend();
    }, REST_MS);
    return;
  }
  // (Chrome lets no page sound before it's been pressed: it comes with the next press then)
  if (ctx.state !== 'running') void ctx.resume();
  if (turning?.wear !== wear) {
    turning?.source.stop();
    const source = ctx.createBufferSource();
    source.buffer = buffer(ctx, groove(ctx.sampleRate, WEAR[wear]));
    source.loop = true;
    source.connect(out);
    source.start(0, Math.random() * TURN_S * TURNS);
    turning = { source, wear };
  }
  if (!lands) return;
  const needle = ctx.createBufferSource();
  needle.buffer = buffer(ctx, [landing(ctx.sampleRate, WEAR[wear])]);
  needle.connect(out);
  needle.start();
}

/** Follows what plays: on while music does (not a podcast), as loud as Spotify is, the needle set down for each record. */
export function startVinylSound(spotify: SpotifyAdapter): () => void {
  let record: string | null = null;
  let last = '';
  /** heard a moment as it's turned on, with nothing playing */
  let sampled: ReturnType<typeof setTimeout> | undefined;
  let was = settings.vinylSound;
  const follow = () => {
    const wear = settings.vinylSound;
    const picked = wear !== was;
    was = wear;
    if (wear === 'off') {
      record = null;
      last = '';
      clearTimeout(sampled);
      sampled = undefined;
      return play('soft', 0, false);
    }
    const now = spotify.nowPlaying();
    const music = /^spotify:(track|local):/.test(now.track?.uri ?? '') && !now.paused && spotify.playsHere();
    if (!music && picked) {
      clearTimeout(sampled);
      sampled = setTimeout(() => ((sampled = undefined), (last = ''), follow()), 3500);
      last = '';
      return play(wear, loudness(now.volume, now.muted) || loudness(0.5, false), true);
    }
    if (sampled && !music) return;
    clearTimeout(sampled);
    sampled = undefined;
    const level = music ? loudness(now.volume, now.muted) : 0;
    const on = music ? now.track!.album.uri || now.track!.uri : record;
    const lands = music && (on !== record || picked);
    const key = `${wear} ${level.toFixed(4)}`;
    if (key === last && !lands) return;
    last = key;
    record = on;
    play(wear, level, lands);
  };
  const stops = [spotify.onSongChange(follow), spotify.onPlayPause(follow), every(follow, 400)];
  const pressed = () => {
    if (context?.state === 'suspended' && out && last && !last.endsWith(' 0.0000')) void context.resume();
  };
  addEventListener('pointerdown', pressed, true);
  return () => {
    stops.forEach((stop) => stop());
    clearTimeout(sampled);
    clearTimeout(resting);
    removeEventListener('pointerdown', pressed, true);
    void context?.close();
    context = out = turning = null;
  };
}
