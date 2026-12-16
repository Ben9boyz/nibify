// The Lag button, beside Report at the top of the window, while nibify is being made: for 30 seconds it watches how
// smoothly the window draws (each frame's time, and the stalls the browser itself counts as long tasks), split by what
// was going on (scrolling, a song just changed, neither), and how long each of nibify's own parts took (timed). Then it
// copies the report, to paste to Claude. For a slow computer, where nothing automated can look.
// Shift-click compares: rounds one after another, nibify as it is, then with one costly thing taken away in each (its
// rules for every element, the Now Playing video, the right panel, the room's painted background, everything moving,
// its whole style sheet). What the browser does for those (style, drawing, video) shows in no part's time, only in
// the frames and the freezes.
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';
import { settings } from './settings.svelte';
import { toast } from './pagereport';

type Sum = { count: number; total: number; worst: number };
type Moment = 'scrolling' | 'song change' | 'still';
const MOMENTS: Moment[] = ['scrolling', 'song change', 'still'];

/** while recording: each part's time, by name (null when not recording, so timing costs nothing) */
let parts: Map<string, Sum> | null = null;

const add = (sums: Map<string, Sum>, name: string, ms: number) => {
  const s = sums.get(name) ?? { count: 0, total: 0, worst: 0 };
  s.count++;
  s.total += ms;
  s.worst = Math.max(s.worst, ms);
  sums.set(name, s);
};

/** `fn`, its time counted under `name` while the Lag button records (and just `fn`'s own cost otherwise) */
export function timed<A extends unknown[], R>(name: string, fn: (...a: A) => R): (...a: A) => R {
  return function (this: unknown, ...a: A): R {
    if (!parts) return fn.apply(this, a);
    const t = performance.now();
    try {
      return fn.apply(this, a);
    } finally {
      if (parts) add(parts, name, performance.now() - t);
    }
  };
}

/** after a scroll, frames count as the scroll's for this long; after a song change, for this long */
const SCROLL_MS = 300;
const SONG_MS = 1500;

/** a page counts as open (the window answering again) once this long passes without a frame over SLOW_FRAME_MS */
const QUIET_MS = 300;
const SLOW_FRAME_MS = 50;

/** How long each page took to open: from the moment it was asked for to the end of the last slow frame before the
 *  window went quiet. `cut` when the next page, or the end of the recording, came before it went quiet. */
export function pageOpens(opens: number[], slowFrames: number[], end: number, quietMs = QUIET_MS): { ms: number; cut: boolean }[] {
  return opens.map((o, i) => {
    const until = opens[i + 1] ?? end;
    let settled = o;
    for (const s of slowFrames) {
      if (s < o) continue;
      if (s >= until || s - settled >= quietMs) break;
      settled = s;
    }
    return { ms: settled - o, cut: until - settled < quietMs };
  });
}

/** a turn of the wheel that moved nothing within this long counts as one the page didn't answer */
const DEAD_WHEEL_MS = 150;

/** The wheel's turns (down, over the main view) that no scroll followed within `afterMs` */
export function deadWheels(wheels: number[], scrolls: number[], afterMs = DEAD_WHEEL_MS): number[] {
  return wheels.filter((w) => !scrolls.some((s) => s >= w && s - w <= afterMs));
}

/** a page opened: how long the window was busy (pageOpens), when its songs showed, and until when the wheel didn't
 *  move it (null: no songs seen, or no turn of the wheel lost) */
export type PageOpen = { ms: number; cut: boolean; songsMs: number | null; deadMs: number | null; deadOn?: string };

/** an element, briefly: its tag and first two classes (or id, or test id) */
const brief = (el: Element | null): string => {
  if (!el) return 'nothing';
  const name = el.id ? `#${el.id}` : el.getAttribute('data-testid') ? `[${el.getAttribute('data-testid')}]` : [...el.classList].slice(0, 2).map((c) => `.${c}`).join('');
  return `${el.tagName.toLowerCase()}${name}`;
};
/** where a turn of the wheel landed: the element and its two parents, and the first part above it that can scroll
 *  (or none: nothing there could be scrolled yet) */
export function wheelSpot(target: Element | null): string {
  const chain = [target, target?.parentElement ?? null, target?.parentElement?.parentElement ?? null].filter(Boolean).map((e) => brief(e!)).reverse().join(' > ');
  let el = target;
  while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll|overlay/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  return `${chain || 'nothing'} (scrolls: ${el ? brief(el) : 'none'})`;
}

/** the last of `dead` in each page's time (from its opening to the next one, or the end), after its opening */
export function lastDead(opens: number[], dead: number[], end: number): (number | null)[] {
  return opens.map((o, i) => {
    const mine = dead.filter((d) => d >= o && d < (opens[i + 1] ?? end));
    return mine.length ? Math.max(...mine) - o : null;
  });
}

/** the song rows of Spotify's pages (each page's own: a row from the page before doesn't count) */
const ROW = ".Root__main-view [data-testid='tracklist-row']";
/** how long after a page opens its songs are looked for */
const SONGS_WAIT_MS = 6000;

/** one recording's report, and the numbers that sum it up */
export type LagResult = { text: string; frozenMs: number | null; stutter: number; frames: number; seconds: number; opens: PageOpen[] };
export type LagRecording = { stop: (o?: { brief?: boolean }) => LagResult };

/** Records until stopped, then gives the report. */
export function recordLag(spotify: SpotifyAdapter): LagRecording {
  const start = performance.now();
  parts = new Map();
  let scrolledAt = -Infinity;
  let songAt = -Infinity;
  let scrolls = 0;
  let songs = 0;
  let changes = 0;
  const momentAt = (t: number): Moment => (t - songAt < SONG_MS ? 'song change' : t - scrolledAt < SCROLL_MS ? 'scrolling' : 'still');

  const frames: Record<Moment, number[]> = { scrolling: [], 'song change': [], still: [] };
  // (the ends of the slow frames, and the moments a page was asked for: how long each page took to open)
  const slowFrames: number[] = [];
  const opened: number[] = [];
  // (each page's songs: when they first showed, looked for once a frame while it's new)
  const songsAt: (number | null)[] = [];
  let looking: { i: number; before: Set<Element> } | null = null;
  const lookForSongs = (t: number) => {
    if (!looking) return;
    const at = opened[looking.i]!;
    if (t - at > SONGS_WAIT_MS) return void (looking = null);
    const before = looking.before;
    if ([...document.querySelectorAll(ROW)].some((r) => !before.has(r))) {
      songsAt[looking.i] = t - at;
      looking = null;
    }
  };
  let last = 0;
  let raf = 0;
  const frame = (t: number) => {
    if (last) frames[momentAt(t)].push(t - last);
    if (last && t - last > SLOW_FRAME_MS) slowFrames.push(t);
    lookForSongs(t);
    last = t;
    raf = requestAnimationFrame(frame);
  };
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(frame);

  const longs = new Map<string, Sum>();
  let po: PerformanceObserver | null = null;
  try {
    po = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) add(longs, momentAt(e.startTime), e.duration);
    });
    po.observe({ type: 'longtask', buffered: false });
  } catch {
    po = null;
  }

  // (the wheel turned down over the main view, and the main view's scrolls: a turn nothing followed is a lost one)
  const wheels: number[] = [];
  const wheelOn = new Map<number, string>();
  const mainScrolls: number[] = [];
  const inMain = (e: Event) => e.target instanceof Element && !!e.target.closest('.Root__main-view');
  const onScroll = (e: Event) => {
    scrolledAt = performance.now();
    scrolls++;
    if (inMain(e)) mainScrolls.push(scrolledAt);
  };
  const onWheel = (e: WheelEvent) => {
    if (!(e.deltaY > 0 && inMain(e))) return;
    const t = performance.now();
    wheels.push(t);
    // (only in a page's first seconds, where a lost turn tells something: what it landed on)
    if (opened.length && t - opened.at(-1)! < SONGS_WAIT_MS) wheelOn.set(t, wheelSpot(e.target as Element));
  };
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  document.addEventListener('wheel', onWheel, { capture: true, passive: true });
  const offSong = spotify.onSongChange(() => {
    songAt = performance.now();
    songs++;
  });
  const offNav = spotify.onNavigate(() => {
    opened.push(performance.now());
    songsAt.push(null);
    looking = { i: opened.length - 1, before: new Set(document.querySelectorAll(ROW)) };
  });
  const churn = new MutationObserver((r) => (changes += r.length));
  churn.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });

  return {
    stop: ({ brief = false } = {}) => {
      const seconds = (performance.now() - start) / 1000;
      const own = parts ?? new Map<string, Sum>();
      parts = null;
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      po?.disconnect();
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('wheel', onWheel, { capture: true });
      offSong();
      offNav();
      churn.disconnect();
      const all = MOMENTS.flatMap((m) => frames[m]);
      const end = performance.now();
      const dead = lastDead(opened, deadWheels(wheels, mainScrolls), end);
      const opens: PageOpen[] = pageOpens(opened, slowFrames, end).map((o, i) => {
        const d = dead[i] ?? null;
        return { ...o, songsMs: songsAt[i] ?? null, deadMs: d, deadOn: d === null ? undefined : wheelOn.get(opened[i]! + d) };
      });
      return {
        text: lagReport({ seconds, frames, longs: po ? longs : null, own, scrolls, songs, changes, opens, spotify, brief }),
        frozenMs: po ? [...longs.values()].reduce((n, s) => n + s.total, 0) : null,
        stutter: all.length ? all.filter((x) => x > 33).length / all.length : 0,
        frames: all.length,
        seconds,
        opens,
      };
    },
  };
}

const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)}ms`;
const openText = (o: { ms: number; cut: boolean }) => `${(o.ms / 1000).toFixed(1)} s${o.cut ? '+' : ''}`;
const middleOf = (xs: (number | null)[]) => {
  const seen = xs.filter((x): x is number => x !== null);
  return seen.length ? `${(middle(seen)! / 1000).toFixed(1)} s` : '–';
};
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;

export function lagReport(r: {
  seconds: number;
  frames: Record<Moment, number[]>;
  longs: Map<string, Sum> | null;
  own: Map<string, Sum>;
  scrolls: number;
  songs: number;
  changes: number;
  opens?: PageOpen[];
  spotify: SpotifyAdapter;
  brief?: boolean;
}): string {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lines = r.brief
    ? []
    : [
        `nibify lag report · spotify ${r.spotify.version()} · ${Math.round(r.seconds)} s · Lite mode ${settings.lite ? 'on' : 'off'} · at ${r.spotify.location().replace(/\/[^/]+$/, '/…')}`,
        `computer: ${nav.hardwareConcurrency ?? '?'} cores · ${nav.deviceMemory ?? '?'} GB · window ${innerWidth}×${innerHeight} at ${devicePixelRatio}x · ${document.querySelectorAll('*').length} parts in the window`,
      ];
  lines.push(`while it recorded (${Math.round(r.seconds)} s): ${r.scrolls} scroll steps · ${r.songs} song changes · ${r.changes} changes to the window`, '', 'frames (16.7ms is smooth; over 33ms is a visible stutter):');
  for (const m of MOMENTS) {
    const f = [...r.frames[m]].sort((a, b) => a - b);
    if (!f.length) {
      lines.push(`  ${m}: none`);
      continue;
    }
    const slow = f.filter((x) => x > 33).length;
    lines.push(`  ${m}: ${f.length} frames · middle ${ms(pct(f, 0.5))} · 95% under ${ms(pct(f, 0.95))} · worst ${ms(f[f.length - 1]!)} · ${Math.round((slow / f.length) * 100)}% stutter`);
  }
  const opens = r.opens ?? [];
  lines.push('', `pages opened: ${opens.length || 'none'}${opens.length ? ' (busy: until the window answered again, +: the next page or the end came first · songs: when its songs showed · wheel lost: the last turn of the wheel that moved nothing)' : ''}`);
  const sec = (n: number | null) => (n === null ? '–' : `${(n / 1000).toFixed(1)} s`);
  for (const [i, o] of opens.entries()) lines.push(`  ${i + 1}. busy ${openText(o)} · songs ${sec(o.songsMs)} · wheel lost ${sec(o.deadMs)}${o.deadOn ? ` on ${o.deadOn}` : ''}`);
  lines.push('', 'long tasks (the window frozen over 50ms, by anyone: Spotify, nibify, the browser):');
  if (!r.longs) lines.push('  (this Spotify cannot count them)');
  else if (!r.longs.size) lines.push('  none');
  else for (const [m, s] of r.longs) lines.push(`  ${m}: ${s.count} · ${ms(s.total)} in all · worst ${ms(s.worst)}`);
  const own = [...r.own].sort((a, b) => b[1].total - a[1].total);
  const total = own.reduce((n, [, s]) => n + s.total, 0);
  lines.push('', `nibify's parts: ${ms(total)} in all, ${((total / (r.seconds * 1000)) * 100).toFixed(1)}% of the time (style and drawing the browser does for them not counted):`);
  if (!own.length) lines.push('  none ran');
  for (const [name, s] of own) lines.push(`  ${name}: ${ms(s.total)} · ${s.count}× · ${ms(s.total / s.count)} each · worst ${ms(s.worst)}`);
  return lines.join('\n');
}

// ---- the comparison (Shift-click) ----

/** nibify's style sheet: the theme's user.css, as Spicetify puts it in the page. (Spicetify marks its colors.css, a
 *  single rule of colours, as userCSS too, and puts it first: the sheet is found by its name, else the largest so marked.) */
export function themeSheet(): CSSStyleSheet | null {
  const sheets = [...document.styleSheets].filter((s) => (s.ownerNode as Element | null)?.matches?.('.userCSS, link[href*="user.css"]'));
  const named = sheets.find((s) => /(^|\/)user\.css(\?|#|$)/.test(s.href ?? ''));
  if (named) return named;
  const size = (s: CSSStyleSheet) => {
    try {
      return s.cssRules.length;
    } catch {
      return 0;
    }
  };
  return sheets.sort((a, b) => size(b) - size(a))[0] ?? null;
}

/** a selector list split at its own commas (not those inside :is(…) and the like) */
const splitTop = (sel: string, at: (c: string) => boolean): string[] => {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i]!;
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && at(c)) {
      out.push(sel.slice(from, i));
      from = i + 1;
    }
  }
  out.push(sel.slice(from));
  return out.map((s) => s.trim()).filter(Boolean);
};

/** Which of the costly kinds a rule's selector is: "contains" (:has(…), looked at again whenever anything inside what
 *  it asks about changes) and "every" (it reaches every element: its last part is * or a bare :not(…)/:where(…)) */
export function costly(selector: string): { contains: boolean; every: boolean } {
  const every = splitTop(selector, (c) => c === ',').some((one) => {
    const last = splitTop(one, (c) => c === ' ' || c === '>' || c === '+' || c === '~').at(-1) ?? '';
    return /^(\*|:not\(|:where\()/.test(last);
  });
  return { contains: selector.includes(':has('), every };
}

type RuleList = { cssRules: CSSRuleList; deleteRule(i: number): void; insertRule(text: string, i: number): number };

/** Takes the rules `test` picks out of the sheet (inside @media and the like too); gives how many, and a way to put
 *  them back where they were */
export function takeOut(sheet: CSSStyleSheet, test: (selector: string) => boolean): { count: number; putBack: () => void } {
  const out: { list: RuleList; index: number; text: string }[] = [];
  const walk = (list: RuleList) => {
    for (let i = list.cssRules.length - 1; i >= 0; i--) {
      const r = list.cssRules[i] as CSSRule & { selectorText?: string; cssRules?: CSSRuleList };
      if (typeof r.selectorText === 'string') {
        if (test(r.selectorText)) {
          out.push({ list, index: i, text: r.cssText });
          list.deleteRule(i);
        }
      } else if (r.cssRules && 'insertRule' in r) walk(r as unknown as RuleList);
    }
  };
  walk(sheet);
  return {
    count: out.length,
    putBack: () => {
      for (const o of [...out].reverse()) {
        try {
          o.list.insertRule(o.text, o.index);
        } catch {
          // (a rule the browser won't take back as text; gone until Spotify reloads)
        }
      }
    },
  };
}

export type Round = { name: string; apply: (sheet: CSSStyleSheet) => { count?: number; putBack: () => void } };

/** a style of the round's own, in the window while it lasts */
const withStyle = (css: string, also?: () => () => void) => {
  const el = document.createElement('style');
  el.id = 'nibify-lag-round';
  el.textContent = css;
  document.head.appendChild(el);
  const undo = also?.();
  return { putBack: () => (el.remove(), undo?.()) };
};

/** Spotify's Now Playing video, paused while the round lasts (Spotify starts the next song's again: so again and
 *  again), and played again after */
const videosPaused = () => {
  const paused = new Set<HTMLVideoElement>();
  const pause = () => {
    for (const v of document.querySelectorAll<HTMLVideoElement>('.Root__right-sidebar video')) {
      if (!v.paused) {
        v.pause();
        paused.add(v);
      }
    }
  };
  pause();
  const t = setInterval(pause, 300);
  return () => {
    clearInterval(t);
    for (const v of paused) if (v.isConnected) void v.play?.()?.catch?.(() => {});
  };
};

/** Shift-click's rounds: what in the window costs the most, each taken away in turn (style rules, or a part) */
export const ROUNDS: Round[] = [
  { name: 'as it is', apply: () => ({ putBack: () => {} }) },
  { name: 'without the every-element rules', apply: (s) => takeOut(s, (sel) => costly(sel).every) },
  { name: 'Now Playing video off', apply: () => withStyle('.Root__right-sidebar video { visibility: hidden !important; }', videosPaused) },
  { name: 'right panel hidden', apply: () => withStyle('.Root__right-sidebar { display: none !important; }') },
  {
    name: "the room's background plain (no blurred cover, no glows, not fixed)",
    apply: () => withStyle('body.nibify, body.nibify .Root__top-container, body.nibify .Root__top-container::before, .nib-home-under.leaving { background: var(--nib-room, #121212) !important; background-attachment: scroll !important; }'),
  },
  { name: 'nothing moving (animations and transitions paused)', apply: () => withStyle('*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }') },
  {
    name: "without nibify's style sheet at all",
    apply: (s) => {
      s.disabled = true;
      return { count: s.cssRules.length, putBack: () => (s.disabled = false) };
    },
  },
];

/** a round's settling time: the window restyled once for the rules taken out, before it records */
const SETTLE_MS = 1000;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The four rounds one after another, `seconds` each; `say` shows where it is, `stopped` ends it early (what it has
 *  so far is still reported). The sheet is always put back as it was. */
export async function compareLag(spotify: SpotifyAdapter, { seconds, say, stopped }: { seconds: number; say: (s: string) => void; stopped: () => boolean }): Promise<string> {
  const sheet = themeSheet();
  if (!sheet) return "nibify lag comparison: nibify's style sheet (user.css) wasn't found in the window, so there's nothing to compare.";
  const done: { round: Round; count: number | undefined; result: LagResult }[] = [];
  for (const [n, round] of ROUNDS.entries()) {
    if (stopped()) break;
    let taken: { count?: number; putBack: () => void } = { putBack: () => {} };
    try {
      taken = round.apply(sheet);
      say(`${n + 1}/${ROUNDS.length} …`);
      await wait(SETTLE_MS);
      const rec = recordLag(spotify);
      for (let left = seconds; left > 0 && !stopped(); left--) {
        say(`${n + 1}/${ROUNDS.length} ${left}`);
        await wait(1000);
      }
      done.push({ round, count: taken.count, result: rec.stop({ brief: n > 0 }) });
    } finally {
      taken.putBack();
    }
  }
  const pctOf = (x: number) => `${Math.round(x * 100)}%`;
  const lines = [
    `nibify lag comparison · ${done.length} rounds of ${seconds} s · keep opening playlists and scrolling in each · the sheet: ${sheet.href?.split('/').pop() ?? 'inline'}, ${sheet.cssRules.length} rules`,
    ...done.map(({ round, count, result }, i) => `  ${i + 1}. ${round.name}${count !== undefined ? ` (${count} rules)` : ''}: frozen ${result.frozenMs === null ? '?' : `${pctOf(result.frozenMs / 1000 / result.seconds)} of the time (${ms(result.frozenMs)} in ${Math.round(result.seconds)} s)`} · ${pctOf(result.stutter)} of ${result.frames} frames stutter · pages: ${result.opens.length ? `${result.opens.length} opened, busy middle ${openText({ ms: middle(result.opens.map((o) => o.ms))!, cut: false })}, songs middle ${middleOf(result.opens.map((o) => o.songsMs))}, wheel lost in ${result.opens.filter((o) => o.deadMs !== null).length}` : 'none opened'}`),
  ];
  for (const [i, { round, result }] of done.entries()) lines.push('', `=== round ${i + 1}: ${round.name} ===`, result.text);
  return lines.join('\n');
}

/** The Lag button, at the top of the window beside Report, while nibify is being made. Shift-click: the comparison. */
export function startLagReport(spotify: SpotifyAdapter, { seconds = 30, roundSeconds = 8 } = {}): Unsubscribe {
  const b = document.createElement('button');
  b.id = 'nibify-lag-report';
  b.type = 'button';
  b.textContent = 'Lag';
  b.title = `Record ${seconds} seconds of how smoothly the window draws, then copy a report, to paste to Claude. Shift-click: compare, with each costly part of the window taken away in turn (${ROUNDS.length} × ${roundSeconds} s)`;
  const copy = (text: string) => {
    b.textContent = 'Lag';
    spotify.copy(text).then(
      () => toast('nibify: lag report copied — paste it to Claude (Ctrl+V).'),
      () => {
        console.warn(text);
        toast("nibify: the lag report couldn't be copied. It's in the console (DevTools).");
      },
    );
  };
  let running: { rec: LagRecording; tick: ReturnType<typeof setInterval> } | null = null;
  let comparing: { stop: boolean } | null = null;
  const finish = () => {
    if (!running) return;
    clearInterval(running.tick);
    const { text } = running.rec.stop();
    running = null;
    copy(text);
  };
  b.addEventListener('click', (e) => {
    // (pressed again while it records: stops early, with what it has)
    if (comparing) return void (comparing.stop = true);
    if (running) return finish();
    if (e.shiftKey) {
      const c = (comparing = { stop: false });
      toast(`nibify: comparing lag, ${ROUNDS.length} rounds of ${roundSeconds} s — in each, open a playlist, scroll it a little, open another, the whole time.`);
      void compareLag(spotify, { seconds: roundSeconds, say: (s) => (b.textContent = `Lag ${s}`), stopped: () => c.stop }).then((text) => {
        comparing = null;
        copy(text);
      });
      return;
    }
    let left = seconds;
    b.textContent = `Lag ${left}`;
    running = {
      rec: recordLag(spotify),
      tick: setInterval(() => {
        left--;
        if (left <= 0) finish();
        else b.textContent = `Lag ${left}`;
      }, 1000),
    };
    toast(`nibify: recording lag for ${seconds} s — scroll a long playlist and skip a few songs.`);
  });
  document.body.appendChild(b);
  return () => {
    if (running) {
      clearInterval(running.tick);
      running.rec.stop();
      running = null;
    }
    if (comparing) comparing.stop = true;
    b.remove();
  };
}
