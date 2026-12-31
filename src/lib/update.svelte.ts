// Is there a newer nibify? GitHub says which commits main has; this one is known by its own (vite.config). Spotify can't
// install anything, so what updates it is a script beside the installer (scripts/update.*), which the installer has made the
// computer's answer to `nibify:` links. Should Spotify not pass the link on, the same script's command is on the clipboard.
import { every } from './beat';

const COMMITS = 'https://api.github.com/repos/Ben9boyz/nibify/commits?sha=main&per_page=40';
export const UPDATE_LINK = 'nibify:update';
const EVERY_MS = 30 * 60_000;
/** (it also looks when the window comes back in sight: never more often than this; GitHub answers 60 an hour) */
const LEAST_MS = 10 * 60_000;
/** not while everything else starts */
const FIRST_MS = 12_000;

/** what main has that this nibify hasn't, newest first; empty: it's the newest, or that isn't known */
export const update = $state<{ news: string[] }>({ news: [] });

interface Commit {
  sha: string;
  commit: { message: string; committer: { date: string } };
}

/** What's newer than `build` ("1f529f9, 2026-12-31") among main's commits, newest first. */
export function newer(build: string, commits: Commit[]): string[] {
  const [sha, day] = build.split(', ');
  if (!sha || !day || !commits.length) return [];
  let at = commits.findIndex((c) => c.sha.startsWith(sha));
  // (not among them: from before all of these, or one that was never on main, which would be the later)
  if (at < 0) at = day <= commits.at(-1)!.commit.committer.date.slice(0, 10) ? commits.length : 0;
  return commits.slice(0, at).map((c) => c.commit.message.split('\n')[0]!);
}

export function startUpdates({ build = __NIB_BUILD__, fetcher = fetch as typeof fetch, firstMs = FIRST_MS } = {}): () => void {
  let last = -Infinity;
  const look = async () => {
    if (performance.now() - last < LEAST_MS) return;
    last = performance.now();
    try {
      const r = await fetcher(COMMITS);
      if (r.ok) update.news = newer(build, (await r.json()) as Commit[]);
    } catch {
      // (offline: the next look)
    }
  };
  const first = setTimeout(() => void look(), firstMs);
  const stop = every(() => void look(), EVERY_MS);
  return () => {
    clearTimeout(first);
    stop();
  };
}

/** What does the same by hand, in one line, from wherever the terminal is. `home`: the folder this nibify was built in. */
export const updateCommand = (home: string, mac: boolean): string =>
  mac ? `bash '${home.replaceAll("'", `'\\''`)}/scripts/update.command'` : `powershell -NoProfile -ExecutionPolicy Bypass -File "${home}\\scripts\\update.ps1"`;
