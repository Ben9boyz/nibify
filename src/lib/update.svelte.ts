// Is there a newer nibify, and having it. GitHub says which commits main has; each version's built files lie in its release/
// folder (node build.mjs --release). They're fetched as soon as they're there, checked, and kept in this window's own storage;
// the installed files run them in their own place from the next start on (src/start/loader.js), or at once, by "Update nibify".
// Only the installer changes the 3D shelf and Spicetify's own settings, and it's what's needed after Spotify itself updates.
import { every } from './beat';
import { say } from './say';

const COMMITS = 'https://api.github.com/repos/Ben9boyz/nibify/commits?sha=main&per_page=40';
const FILES = (sha: string, name: string): string => `https://raw.githubusercontent.com/Ben9boyz/nibify/${sha}/release/${name}`;
export const RELEASED = ['nibify.js', 'accueil-core.js', 'accueil.js', 'user.css'] as const;
/** the loader's note: which one is kept, and how often it was begun without staying up */
export const KEPT_KEY = 'nibify:new';
const TOLD_KEY = 'nibify:updated';
const EVERY_MS = 30 * 60_000;
/** (it also looks when the window comes back in sight: never more often than this; GitHub answers 60 an hour) */
const LEAST_MS = 10 * 60_000;
/** not while everything else starts */
const FIRST_MS = 12_000;

/** what main has that this nibify hasn't, newest first; empty: it's the newest, or that isn't known */
export const update = $state<{ news: string[]; busy: boolean; version: string }>({ news: [], busy: false, version: '' });

interface Commit {
  sha: string;
  commit: { message: string; committer: { date: string } };
}
interface Release {
  /** "1.0" (not there in the first ones) */
  version?: string;
  build: string;
  /** when it was committed, in seconds */
  at: number;
  /** each file's SHA-256 */
  files: Record<string, string>;
}
export interface Kept {
  build: string;
  files: Record<string, string>;
}

/** What's newer than `build` ("1f529f9, 2026-12-31") among main's commits, newest first; those that only add the built files
 *  aren't news. */
export function newer(build: string, commits: Commit[]): string[] {
  const [sha, day] = build.split(', ');
  if (!sha || !day || !commits.length) return [];
  let at = commits.findIndex((c) => c.sha.startsWith(sha));
  // (not among them: from before all of these, or one that was never on main, which would be the later)
  if (at < 0) at = day <= commits.at(-1)!.commit.committer.date.slice(0, 10) ? commits.length : 0;
  return commits
    .slice(0, at)
    .map((c) => c.commit.message.split('\n')[0]!)
    .filter((line) => !line.startsWith('Built '));
}

const keepIt = (now: Kept): Promise<void> =>
  new Promise((done, no) => {
    const asked = indexedDB.open('nibify-new', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('files');
    asked.onerror = () => no(asked.error);
    asked.onsuccess = () => {
      const t = asked.result.transaction('files', 'readwrite');
      t.objectStore('files').put(now, 'now');
      t.oncomplete = () => (asked.result.close(), done());
      t.onerror = t.onabort = () => (asked.result.close(), no(t.error));
    };
  });
const sha256 = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const kept = (): { build?: string; tries?: number } => {
  try {
    return (JSON.parse(localStorage.getItem(KEPT_KEY) ?? 'null') as { build?: string } | null) ?? {};
  } catch {
    return {};
  }
};

class GivenUp extends Error {}
let last = '(not looked yet)';
/** for the Report: which files run, and how the last fetching went */
export const updateReport = (): string => {
  const ran = (globalThis as { nibifyRan?: { by: string; why: string } }).nibifyRan;
  return `${ran ? `${ran.by} files run${ran.why && `, ${ran.why}`}` : 'as installed'}; ${last}`;
};

/** Has the files of main's newest ready for the next start. False: they're this one's. */
async function have(sha: string, build: string, at: number, fetcher: typeof fetch, keep: typeof keepIt): Promise<boolean> {
  const get = async (name: string) => {
    const r = await fetcher(FILES(sha, name));
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.text();
  };
  const release = JSON.parse(await get('release.json')) as Release;
  if (release.build === build || release.at <= at) return false;
  update.version = release.version ?? '';
  // (given up by the loader: a later one is waited for)
  const { build: ready, tries = 0 } = kept();
  if (ready === release.build) {
    if (tries >= 3) throw new GivenUp(`${ready} was tried and never stayed up`);
    return true;
  }
  const files: Record<string, string> = {};
  await Promise.all(
    RELEASED.map(async (name) => {
      files[name] = await get(name);
      if ((await sha256(files[name])) !== release.files[name]) throw new Error(`${name} came broken`);
    }),
  );
  await keep({ build: release.build, files });
  localStorage.setItem(KEPT_KEY, JSON.stringify({ build: release.build, at: release.at, tries: 0 }));
  last = `${release.build} fetched, there from the next start`;
  return true;
}

let again: (() => Promise<boolean>) | null = null;
/** "Update nibify": the newest, now. The window begins over with it; Spotify itself isn't closed. */
export async function updateNow(restart: () => void = () => location.reload()): Promise<void> {
  if (update.busy) return;
  update.busy = true;
  try {
    if (!(await again?.())) return void (update.news = []);
    localStorage.setItem(TOLD_KEY, '1');
    restart();
  } catch {
    say(navigator.onLine === false ? "Couldn't update nibify: you're offline." : "Couldn't update nibify. Try again in a moment.");
  } finally {
    update.busy = false;
  }
}

/** Settings' "Check for updates": what there is, had ready if it's newer. */
export async function checkNow(): Promise<'new' | 'newest' | 'given up' | 'offline' | 'failed'> {
  try {
    if (!again) return 'failed';
    return (await again()) ? 'new' : 'newest';
  } catch (e) {
    return e instanceof GivenUp ? 'given up' : navigator.onLine === false ? 'offline' : 'failed';
  }
}

export function startUpdates({ build = __NIB_BUILD__, at = __NIB_AT__, fetcher = fetch as typeof fetch, keep = keepIt, firstMs = FIRST_MS } = {}): () => void {
  if (localStorage.getItem(TOLD_KEY)) {
    localStorage.removeItem(TOLD_KEY);
    // (it's still the old one that runs: this Spotify wouldn't have the new)
    const why = (globalThis as { nibifyRan?: { why: string } }).nibifyRan?.why;
    say(why ? "The new nibify couldn't start here, so the one before it runs. Copy a report for Claude." : `nibify is updated to ${__NIB_VERSION__}.`);
  }
  let looked = -Infinity;
  /** (asked for in Settings while it looks by itself: one looking, for both) */
  let looking: Promise<boolean> | null = null;
  const look = (): Promise<boolean> => (looking ??= lookNow().finally(() => (looking = null)));
  const lookNow = async (): Promise<boolean> => {
    looked = performance.now();
    try {
      const r = await fetcher(COMMITS, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`GitHub: ${r.status}`);
      const commits = (await r.json()) as Commit[];
      const news = newer(build, commits);
      last = 'the newest';
      if (!news.length || !(await have(commits[0]!.sha, build, at, fetcher, keep))) return false;
      update.news = news;
      return true;
    } catch (e) {
      // (offline, or not there yet: the next look)
      last = `not fetched: ${String((e as Error)?.message ?? e).slice(0, 120)}`;
      throw e;
    }
  };
  again = look;
  const quietly = () => void (performance.now() - looked >= LEAST_MS && look().catch(() => {}));
  const first = setTimeout(quietly, firstMs);
  const stop = every(quietly, EVERY_MS);
  return () => {
    clearTimeout(first);
    stop();
    if (again === look) again = null;
  };
}
