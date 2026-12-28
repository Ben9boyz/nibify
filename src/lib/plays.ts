// How often you played each song, from the 2D view's play log: compact's accueil-core notes every play on this
// computer (IndexedDB accueil-stats, store plays: { u: song uri, s: skipped (under 30 s) }) and says so with the
// window event accueil:stats. Skips don't count, as on compact's Stats page. Read once; a new play is added to what was
// read, since an imported history is a hundred thousand plays and more.

export type PlayCounts = ReadonlyMap<string, number>;
type Source = () => Promise<{ u?: string; s?: boolean }[]>;

/** plays read in one go: a few milliseconds of work, so Spotify can draw in between */
const LOT = 3000;

const fromLog: Source = () =>
  new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve([]);
    const req = indexedDB.open('accueil-stats');
    // (no log yet: don't make one, compact makes it with its index)
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      const read: { u?: string; s?: boolean }[] = [];
      const done = (r: typeof read) => (db.close(), resolve(r));
      if (!db.objectStoreNames.contains('plays')) return done([]);
      const store = db.transaction('plays', 'readonly').objectStore('plays');
      const next = (after?: IDBValidKey) => {
        const lot = store.getAll(after === undefined ? null : IDBKeyRange.lowerBound(after, true), LOT);
        lot.onerror = () => done([]);
        lot.onsuccess = () => {
          for (const { u, s } of lot.result) read.push({ u, s });
          if (lot.result.length < LOT) done(read);
          else next(lot.result.at(-1).k);
        };
      };
      next();
    };
  });

let source: Source = fromLog;
let counted: Promise<PlayCounts> | null = null;

/** Tests: where the plays come from. */
export function setPlaysSource(s: Source): void {
  source = s;
  counted = null;
}

export function countPlays(records: { u?: string; s?: boolean }[], before?: PlayCounts): PlayCounts {
  const n = new Map(before);
  for (const r of records) if (r.u && !r.s) n.set(r.u, (n.get(r.u) ?? 0) + 1);
  return n;
}

/** How often you played these songs in all, and the one you played most (its name; none when no one song leads). A song
 *  in there twice counts once. */
export function playsOf(songs: readonly { uri: string; name: string }[], plays: PlayCounts): { all: number; most: string | null; times: number } {
  let all = 0;
  let times = 0;
  let most: string | null = null;
  for (const [uri, name] of new Map(songs.map((s) => [s.uri, s.name]))) {
    const n = plays.get(uri) ?? 0;
    all += n;
    if (n > times) [times, most] = [n, name];
    else if (n === times) most = null;
  }
  return { all, most, times };
}

export function playCounts(): Promise<PlayCounts> {
  return (counted ??= source().then((all) => countPlays(all), () => new Map()));
}

// (the event brings the plays that came; none: an import, or some taken away, so all are read again)
if (typeof window !== 'undefined')
  window.addEventListener('accueil:stats', (e) => {
    const came = (e as CustomEvent<{ u?: string; s?: boolean }[] | null>).detail;
    counted = came?.length && counted ? counted.then((n) => countPlays(came, n)) : null;
  });
