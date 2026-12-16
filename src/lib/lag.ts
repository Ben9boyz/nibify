// The Lag button, beside Report at the top of the window, while nibify is being made: for 30 seconds it watches how
// smoothly the window draws (each frame's time, and the stalls the browser itself counts as long tasks), split by what
// was going on (scrolling, a song just changed, neither), and how long each of nibify's own parts took (timed). Then it
// copies the report, to paste to Claude. For a slow computer, where nothing automated can look.
import type { SpotifyAdapter, Unsubscribe } from "../spotify/adapter";
import { settings } from "./settings.svelte";
import { toast } from "./pagereport";

type Sum = { count: number; total: number; worst: number };
type Moment = "scrolling" | "song change" | "still";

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
export function timed<A extends unknown[], R>(
  name: string,
  fn: (...a: A) => R,
): (...a: A) => R {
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

export type LagRecording = { stop: () => string };

/** Records until stopped, then gives the report. */
export function recordLag(spotify: SpotifyAdapter): LagRecording {
  const start = performance.now();
  parts = new Map();
  let scrolledAt = -Infinity;
  let songAt = -Infinity;
  let scrolls = 0;
  let songs = 0;
  let changes = 0;
  const momentAt = (t: number): Moment =>
    t - songAt < SONG_MS
      ? "song change"
      : t - scrolledAt < SCROLL_MS
        ? "scrolling"
        : "still";

  const frames: Record<Moment, number[]> = {
    scrolling: [],
    "song change": [],
    still: [],
  };
  let last = 0;
  let raf = 0;
  const frame = (t: number) => {
    if (last) frames[momentAt(t)].push(t - last);
    last = t;
    raf = requestAnimationFrame(frame);
  };
  if (typeof requestAnimationFrame === "function")
    raf = requestAnimationFrame(frame);

  const longs = new Map<string, Sum>();
  let longsSeen = false;
  let po: PerformanceObserver | null = null;
  try {
    po = new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        add(longs, momentAt(e.startTime), e.duration);
    });
    po.observe({ type: "longtask", buffered: false });
    longsSeen = true;
  } catch {
    po = null;
  }

  const onScroll = () => {
    scrolledAt = performance.now();
    scrolls++;
  };
  document.addEventListener("scroll", onScroll, {
    capture: true,
    passive: true,
  });
  const offSong = spotify.onSongChange(() => {
    songAt = performance.now();
    songs++;
  });
  const churn = new MutationObserver((r) => (changes += r.length));
  churn.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });

  return {
    stop: () => {
      const seconds = (performance.now() - start) / 1000;
      const own = parts ?? new Map<string, Sum>();
      parts = null;
      cancelAnimationFrame(raf);
      po?.disconnect();
      document.removeEventListener("scroll", onScroll, { capture: true });
      offSong();
      churn.disconnect();
      return lagReport({
        seconds,
        frames,
        longs: longsSeen ? longs : null,
        own,
        scrolls,
        songs,
        changes,
        spotify,
      });
    },
  };
}

const ms = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)}ms`;
const pct = (sorted: number[], p: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;

export function lagReport(r: {
  seconds: number;
  frames: Record<Moment, number[]>;
  longs: Map<string, Sum> | null;
  own: Map<string, Sum>;
  scrolls: number;
  songs: number;
  changes: number;
  spotify: SpotifyAdapter;
}): string {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lines = [
    `nibify lag report · spotify ${r.spotify.version()} · ${Math.round(r.seconds)} s · Lite mode ${settings.lite ? "on" : "off"} · at ${r.spotify.location().replace(/\/[^/]+$/, "/…")}`,
    `computer: ${nav.hardwareConcurrency ?? "?"} cores · ${nav.deviceMemory ?? "?"} GB · window ${innerWidth}×${innerHeight} at ${devicePixelRatio}x · ${document.querySelectorAll("*").length} parts in the window`,
    `while it recorded: ${r.scrolls} scroll steps · ${r.songs} song changes · ${r.changes} changes to the window`,
    "",
    "frames (16.7ms is smooth; over 33ms is a visible stutter):",
  ];
  for (const m of ["scrolling", "song change", "still"] as Moment[]) {
    const f = [...r.frames[m]].sort((a, b) => a - b);
    if (!f.length) {
      lines.push(`  ${m}: none`);
      continue;
    }
    const slow = f.filter((x) => x > 33).length;
    lines.push(
      `  ${m}: ${f.length} frames · middle ${ms(pct(f, 0.5))} · 95% under ${ms(pct(f, 0.95))} · worst ${ms(f[f.length - 1]!)} · ${Math.round((slow / f.length) * 100)}% stutter`,
    );
  }
  lines.push(
    "",
    "long tasks (the window frozen over 50ms, by anyone: Spotify, nibify, the browser):",
  );
  if (!r.longs) lines.push("  (this Spotify cannot count them)");
  else if (!r.longs.size) lines.push("  none");
  else
    for (const [m, s] of r.longs)
      lines.push(
        `  ${m}: ${s.count} · ${ms(s.total)} in all · worst ${ms(s.worst)}`,
      );
  const own = [...r.own].sort((a, b) => b[1].total - a[1].total);
  const total = own.reduce((n, [, s]) => n + s.total, 0);
  lines.push(
    "",
    `nibify's parts: ${ms(total)} in all, ${((total / (r.seconds * 1000)) * 100).toFixed(1)}% of the time (style and drawing the browser does for them not counted):`,
  );
  if (!own.length) lines.push("  none ran");
  for (const [name, s] of own)
    lines.push(
      `  ${name}: ${ms(s.total)} · ${s.count}× · ${ms(s.total / s.count)} each · worst ${ms(s.worst)}`,
    );
  return lines.join("\n");
}

/** The Lag button, at the top of the window beside Report, while nibify is being made. */
export function startLagReport(
  spotify: SpotifyAdapter,
  { seconds = 30 } = {},
): Unsubscribe {
  const b = document.createElement("button");
  b.id = "nibify-lag-report";
  b.type = "button";
  b.textContent = "Lag";
  b.title = `Record ${seconds} seconds of how smoothly the window draws, then copy a report, to paste to Claude`;
  let running: {
    rec: LagRecording;
    tick: ReturnType<typeof setInterval>;
  } | null = null;
  const finish = () => {
    if (!running) return;
    clearInterval(running.tick);
    const text = running.rec.stop();
    running = null;
    b.textContent = "Lag";
    spotify.copy(text).then(
      () => toast("nibify: lag report copied — paste it to Claude (Ctrl+V)."),
      () => {
        console.warn(text);
        toast(
          "nibify: the lag report couldn't be copied. It's in the console (DevTools).",
        );
      },
    );
  };
  b.addEventListener("click", () => {
    // (pressed again while it records: stops early, with what it has)
    if (running) return finish();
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
    toast(
      `nibify: recording lag for ${seconds} s — scroll a long playlist and skip a few songs.`,
    );
  });
  document.body.appendChild(b);
  return () => {
    if (running) {
      clearInterval(running.tick);
      running.rec.stop();
      running = null;
    }
    b.remove();
  };
}
