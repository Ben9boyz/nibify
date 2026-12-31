// The listening log's part of niben.no (lib/niben.svelte.ts): which plays have been sent, those that came from the other
// computers put in, and those deleted taken out. The log itself is accueil-core's (IndexedDB accueil-stats): read here straight
// from there, a lot at a time, and written through it. What's been sent is kept in a small database beside it.

/** one play, as accueil-core notes it */
export interface Play {
  k: string;
  t: number;
  ms: number;
  u: string;
  ty: string;
  n: string;
  an: string[];
  a?: string[];
  al?: string;
  aln?: string;
  img?: string;
  d?: number;
  c?: string;
  cn?: string;
  s?: boolean;
  src?: string;
}
interface Song {
  u: string;
  n: string;
  a: string[];
  an: string[];
  al: string;
  aln: string;
  img: string;
  d: number;
  ty: string;
}
type Row = [song: number, t: number, ms: number, skipped: number, src: string, c: string, cn: string];
export interface Parcel {
  songs: Song[];
  plays: Row[];
  gone: [string, number][];
}

/** songs said once, each play by its song's place */
export function pack(plays: Play[], gone: string[] = []): Parcel {
  const at = new Map<string, number>();
  const songs: Song[] = [];
  const rows = plays.map((p): Row => {
    let i = at.get(p.u);
    if (i === undefined) {
      at.set(p.u, (i = songs.length));
      songs.push({ u: p.u, n: p.n, a: p.a ?? [], an: p.an ?? [], al: p.al ?? '', aln: p.aln ?? '', img: p.img ?? '', d: p.d ?? 0, ty: p.ty });
    }
    return [i, p.t, p.ms, p.s ? 1 : 0, p.src ?? 'live', p.c ?? '', p.cn ?? ''];
  });
  const cut = (k: string): [string, number] => [k.slice(0, k.lastIndexOf('@')), Number(k.slice(k.lastIndexOf('@') + 1))];
  return { songs, plays: rows, gone: gone.map(cut).filter(([u, s]) => u && s > 0) };
}
const keyOf = (u: string, t: number) => `${u}@${Math.floor(t / 1000)}`;
export function unpack({ songs, plays, gone }: Parcel): { plays: Play[]; gone: string[] } {
  return {
    plays: plays.flatMap(([i, t, ms, s, src, c, cn]) => (songs[i] ? [{ ...songs[i], k: keyOf(songs[i].u, t), t, ms, c, cn, s: !!s, src }] : [])),
    gone: gone.map(([u, s]) => `${u}@${s}`),
  };
}

/** the log, and the note of what's been sent */
export interface PlayLog {
  keys(): Promise<string[]>;
  read(keys: string[]): Promise<Play[]>;
  put(plays: Play[]): Promise<void>;
  take(keys: string[]): Promise<void>;
  /** what counts plays looks again */
  changed(): void;
  sent(): Promise<Set<string>>;
  mark(keys: string[], sent: boolean): Promise<void>;
  gone(): Promise<string[]>;
  setGone(keys: string[], waiting: boolean): Promise<void>;
  forget(): Promise<void>;
}

interface Core {
  statsAdd(plays: Play[], quiet?: boolean): Promise<unknown>;
  statsRemove(keys: string[], quiet?: boolean): Promise<unknown>;
}
const core = () => (globalThis as { AccueilCore?: Partial<Core> }).AccueilCore;
/** there is a log to share (accueil-core is up) */
export const hasLog = (): boolean => typeof core()?.statsAdd === 'function' && typeof indexedDB !== 'undefined';

const open = (name: string, make?: (db: IDBDatabase) => void): Promise<IDBDatabase> =>
  new Promise((done, no) => {
    const asked = indexedDB.open(name, make ? 1 : undefined);
    // (the log isn't made here: accueil-core makes it with its index)
    asked.onupgradeneeded = () => (make ? make(asked.result) : asked.transaction?.abort());
    asked.onsuccess = () => done(asked.result);
    asked.onerror = () => no(asked.error);
  });
async function within<T>(db: Promise<IDBDatabase>, store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>[]): Promise<T[]> {
  const base = await db;
  return new Promise((done, no) => {
    const t = base.transaction(store, mode);
    const asked = run(t.objectStore(store));
    t.oncomplete = () => done(asked.map((r) => r.result));
    t.onerror = t.onabort = () => no(t.error);
  });
}

export function realLog(): PlayLog {
  let log: Promise<IDBDatabase> | null = null;
  let notes: Promise<IDBDatabase> | null = null;
  // (one that couldn't be opened is asked for again next time)
  const plays = () => (log ??= open('accueil-stats').catch((e) => ((log = null), Promise.reject(e))));
  const note = () => (notes ??= open('nibify-niben', (db) => ['sent', 'gone'].forEach((s) => db.createObjectStore(s))).catch((e) => ((notes = null), Promise.reject(e))));
  const set = (store: string, keys: string[], on: boolean) => (keys.length ? within(note(), store, 'readwrite', (s) => keys.map((k) => (on ? s.put(1, k) : s.delete(k)) as IDBRequest<unknown>)).then(() => {}) : Promise.resolve());
  const all = async (db: Promise<IDBDatabase>, store: string) => (await within(db, store, 'readonly', (s) => [s.getAllKeys()]))[0] as string[];
  return {
    keys: () => all(plays(), 'plays'),
    read: async (keys) => (await within(plays(), 'plays', 'readonly', (s) => keys.map((k) => s.get(k) as IDBRequest<Play | undefined>))).filter((p) => !!p),
    put: async (list) => void (list.length && (await core()!.statsAdd!(list, true))),
    take: async (keys) => void (keys.length && (await core()!.statsRemove!(keys, true))),
    changed: () => void window.dispatchEvent(new CustomEvent('accueil:stats', { detail: [] })),
    sent: async () => new Set(await all(note(), 'sent')),
    mark: (keys, sent) => set('sent', keys, sent),
    gone: () => all(note(), 'gone'),
    setGone: (keys, waiting) => set('gone', keys, waiting),
    forget: async () => {
      for (const s of ['sent', 'gone']) await within(note(), s, 'readwrite', (o) => [o.clear()]);
    },
  };
}
