// How often you played each song, from the 2D view's play log: compact's accueil-core notes every play on this
// computer (IndexedDB accueil-stats, store plays: { u: song uri, s: skipped (under 30 s) }) and says so with the
// window event accueil:stats. Skips don't count, as on compact's Stats page. Read once, again after each new play.

export type PlayCounts = ReadonlyMap<string, number>;
type Source = () => Promise<{ u?: string; s?: boolean }[]>;

const fromLog: Source = () =>
  new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve([]);
    const req = indexedDB.open('accueil-stats');
    // (no log yet: don't make one, compact makes it with its index)
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('plays')) return (db.close(), resolve([]));
      const all = db.transaction('plays', 'readonly').objectStore('plays').getAll();
      all.onsuccess = () => (db.close(), resolve(all.result));
      all.onerror = () => (db.close(), resolve([]));
    };
  });

let source: Source = fromLog;
let counted: Promise<PlayCounts> | null = null;

/** Tests: where the plays come from. */
export function setPlaysSource(s: Source): void {
  source = s;
  counted = null;
}

export function countPlays(records: { u?: string; s?: boolean }[]): PlayCounts {
  const n = new Map<string, number>();
  for (const r of records) if (r.u && !r.s) n.set(r.u, (n.get(r.u) ?? 0) + 1);
  return n;
}

export function playCounts(): Promise<PlayCounts> {
  return (counted ??= source().then(countPlays, () => new Map()));
}

if (typeof window !== 'undefined') window.addEventListener('accueil:stats', () => (counted = null));
