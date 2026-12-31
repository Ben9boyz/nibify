// A song's Canvas in nibify's full screen: Spotify's own video, in its panel underneath, drawn again picture by picture (it
// can't be moved, nor always loaded a second time). With no panel open to have it, it's played from its address, if
// Spotify gives that with the song. Never a music video, which carries the sound.
import type { Track } from '../spotify/adapter';
import { every } from './beat';
import { lightIn } from './canvasLight';
import { hasCanvas } from './canvases';
import { isCanvas } from './restVideo';

/** Canvases run at 24 to 30 pictures a second */
const PICTURE_MS = 30;
/** the panel is looked in this often */
const LOOK_MS = 200;
/** a song whose Canvas is the very one before it: shown again after this */
const SAME_MS = 1300;
/** no video in the panel by now: from its address */
const OWN_MS = 1200;
const WIDEST = 900;
/** how light the picture is, looked at so long after it came: a few times, each fetches a picture back from the graphics card */
const LIGHT_MS = [0, 1500, 4000];

export interface Mirror {
  /** what plays now: the picture goes at another song, till its own is there */
  song(track: Track | null, paused: boolean): void;
  stop(): void;
}

/** for the Report: where the last one came from, or why there was none */
let last = '(not opened yet)';
export const mirrorReport = (): string => last;

const named = new WeakMap<object, string>();
let count = 0;
/** which clip a video has (a stream has no address) */
const clipOf = (v: HTMLVideoElement): string => {
  if (!v.srcObject) return v.currentSrc;
  if (!named.has(v.srcObject)) named.set(v.srcObject, `stream ${++count}`);
  return named.get(v.srcObject)!;
};

export function mirrorCanvas(node: HTMLCanvasElement, onshow: (shows: boolean) => void, /** how light it is, for words to lie on it: the lightest it's been seen; looked at only while it's wanted */ light?: { wanted: () => boolean; is: (light: number) => void }): Mirror {
  const g = node.getContext('2d');
  let track: Track | null = null;
  let since = 0;
  let before = '';
  let clip = '';
  let shows = false;
  let video: HTMLVideoElement | null = null;
  let own: HTMLVideoElement | null = null;
  let drawn = 0;
  let came = 0;
  let looks = 0;
  let lightest = 0;
  let at = -1;
  const show = (on: boolean): void => {
    if (on !== shows) onshow((shows = on));
  };
  const measure = (now: number): void => {
    came ||= now;
    if (!light || looks >= LIGHT_MS.length || now - came < LIGHT_MS[looks]! || !light.wanted()) return;
    looks++;
    light.is((lightest = Math.max(lightest, lightIn(node))));
  };
  const drop = () => {
    own?.pause();
    own?.removeAttribute('src');
    own?.load();
    own = null;
  };
  const seek = (now: number): HTMLVideoElement | null => {
    if (!track || track.isVideo) return null;
    const theirs = [...document.querySelectorAll<HTMLVideoElement>('.Root__right-sidebar video')].find((v) => v.readyState >= 2 && !v.error && isCanvas(v));
    if (theirs) {
      if (own) drop();
      return theirs;
    }
    if (!own && track.canvasUrl && now - since > OWN_MS) {
      own = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: track.canvasUrl });
      void own.play()?.catch?.(() => {});
    }
    return own && own.readyState >= 2 && !own.error ? own : null;
  };
  let frame = 0;
  const look = () => {
    video = seek(performance.now());
    const its = video ? clipOf(video) : '';
    // (Spotify's panel has the last song's a moment longer)
    if (video && (video === own || its !== before || (performance.now() - since > SAME_MS && hasCanvas(track) !== false))) {
      clip = its;
      last = `${video === own ? 'from its address' : "from Spotify's panel"}, ${video.videoWidth}×${video.videoHeight}`;
      frame ||= requestAnimationFrame(draw);
      return;
    }
    last = `none: ${video ? "the panel has the last song's" : own ? `its address gave nothing (${own.error?.code ?? 'still loading'})` : `${document.querySelectorAll('.Root__right-sidebar video').length} video(s) in the panel, ${track?.canvasUrl ? 'an' : 'no'} address`}`;
    video = null;
    show(false);
  };
  /** (only while there's a video: without one there's just the looking) */
  function draw(now: number): void {
    frame = video ? requestAnimationFrame(draw) : 0;
    if (!g || !video || video.currentTime === at || now - drawn < PICTURE_MS) return;
    const k = Math.min(1, WIDEST / video.videoWidth);
    const [w, h] = [Math.round(video.videoWidth * k), Math.round(video.videoHeight * k)];
    if (!w || !h) return;
    if (node.width !== w || node.height !== h) Object.assign(node, { width: w, height: h });
    try {
      g.drawImage(video, 0, 0, w, h);
    } catch {
      return show(false);
    }
    at = video.currentTime;
    drawn = now;
    measure(now);
    show(true);
  }
  const looking = every(look, LOOK_MS);
  return {
    song(next, paused) {
      if (next?.uri !== track?.uri) {
        before = clip;
        since = performance.now();
        video = null;
        came = looks = lightest = 0;
        drop();
        show(false);
      }
      track = next;
      if (own && paused !== own.paused) void (paused ? own.pause() : own.play()?.catch?.(() => {}));
    },
    stop() {
      looking();
      cancelAnimationFrame(frame);
      drop();
    },
  };
}
