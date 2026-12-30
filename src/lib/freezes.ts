// For the report: the moments the window stood still, and what it was busy with. The browser keeps this itself (its "long
// animation frames": over 50 ms) and hands it over afterwards, so nothing is timed or looked at in between. What each is
// told by: how long, what came just before (a right-click, a song change, a press), how much of it went to styling and
// layout, and the scripts that took longest, by file and function: whether it is Spotify's own or nibify's.
// (Files and functions only: never an address, an element's id or a name.)
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

interface Script {
  duration: number;
  sourceURL?: string;
  sourceFunctionName?: string;
  sourceCharPosition?: number;
  invokerType?: string;
  /** `Animation.onfinish`, `DIV#id.onclick`: of the last only the event is told */
  invoker?: string;
  forcedStyleAndLayoutDuration?: number;
}
export interface LongFrame {
  startTime: number;
  duration: number;
  styleAndLayoutStart?: number;
  scripts?: Script[];
}
type After = 'right-click' | 'song change' | 'press' | 'nothing pressed';
interface Freeze {
  after: After;
  ms: number;
  text: string;
}

/** a freeze that begins this long after something is put down to it */
const AFTER_MS = 1500;
/** the last few after a right-click and after a song change, and the longest of the rest */
const KEPT = 4;
const LONG_MS = 100;
/** a script that took less than this isn't worth a name */
const SCRIPT_MS = 10;

const file = (url = '') => url.split(/[?#]/)[0]!.split('/').pop()!.slice(0, 40) || 'unknown';

/** One of them in words. */
export function describe({ duration, startTime, styleAndLayoutStart, scripts = [] }: LongFrame): string {
  const style = styleAndLayoutStart ? startTime + duration - styleAndLayoutStart : 0;
  const long = scripts.filter((s) => s.duration >= SCRIPT_MS).sort((a, b) => b.duration - a.duration);
  const names = long.slice(0, 3).map((s) => {
    const forced = Math.round(s.forcedStyleAndLayoutDuration ?? 0);
    return `${file(s.sourceURL)}${s.sourceFunctionName ? ` ${s.sourceFunctionName.slice(0, 40)}` : ''}${(s.sourceCharPosition ?? -1) >= 0 ? `@${s.sourceCharPosition}` : ''} (${s.invokerType ?? '?'}${s.invokerType === 'event-listener' ? (/\.on[a-z]+$/.exec(s.invoker ?? '')?.[0].replace('.', ' ') ?? '') : ''}) ${Math.round(s.duration)} ms${forced >= SCRIPT_MS ? `, ${forced} of it layout` : ''}`;
  });
  return `${Math.round(duration)} ms: styling and drawing ${Math.round(style)}, ${names.join(' + ') || 'no script to name'}`;
}

const kept = new Map<After, Freeze[]>();
const ORDER: After[] = ['right-click', 'song change', 'press', 'nothing pressed'];
export const freezes = (): string => ORDER.flatMap((a) => (kept.get(a) ?? []).map((f) => `after ${a}, ${f.text}`)).join('\n  ') || '(none yet)';

function keep(after: After, ms: number, text: string): void {
  const list = kept.get(after) ?? [];
  list.push({ after, ms, text });
  if (list.length > KEPT) {
    // (a right-click's and a song's: the newest. The rest: the longest)
    const newest = after === 'right-click' || after === 'song change';
    list.splice(newest ? 0 : list.reduce((least, f, i) => (f.ms < list[least]!.ms ? i : least), 0), 1);
  }
  kept.set(after, list);
}

export function startFreezes(spotify: SpotifyAdapter): Unsubscribe {
  if (typeof PerformanceObserver !== 'function' || !PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) return () => {};
  kept.clear();
  const last: Partial<Record<After, number>> = {};
  const press = (e: Event) => (last.press = e.timeStamp);
  const right = (e: Event) => (last['right-click'] = e.timeStamp);
  const off = spotify.onSongChange(() => (last['song change'] = performance.now()));
  const watch = new PerformanceObserver((list) => {
    for (const f of list.getEntries() as unknown as LongFrame[]) {
      const end = f.startTime + f.duration;
      // (what came last before it was over: a freeze can have begun a little before the event it holds up)
      const [after] = ORDER.filter((a) => last[a] !== undefined && last[a]! <= end && f.startTime - last[a]! < AFTER_MS).sort((a, b) => last[b]! - last[a]!);
      if (after !== 'right-click' && after !== 'song change' && f.duration < LONG_MS) continue;
      keep(after ?? 'nothing pressed', f.duration, describe(f));
    }
  });
  watch.observe({ type: 'long-animation-frame', buffered: false });
  document.addEventListener('pointerdown', press, true);
  document.addEventListener('keydown', press, true);
  document.addEventListener('contextmenu', right, true);
  return () => {
    watch.disconnect();
    off();
    document.removeEventListener('pointerdown', press, true);
    document.removeEventListener('keydown', press, true);
    document.removeEventListener('contextmenu', right, true);
  };
}
