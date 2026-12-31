// niben.no (Settings → niben.no): for who wants it, the listening log, the pins, "listen later" and the settings are kept on
// niben.no too, and are the same on each computer that's logged in. Everything stays on this computer as before, and is all that's read: this only
// carries what's new both ways, so nibify is the same offline. The other end is public/_nibify.inc.php in the niben repo.
import { every } from './beat';
import { merge, same } from './merge';
import { hasLog, pack, realLog, unpack, type Parcel, type PlayLog } from './nibenPlays';
import { loadSettings, settings, takeSettings } from './settings.svelte';
import type { SpotifyAdapter } from '../spotify/adapter';

const API = 'https://niben.no/api.php?action=';
export const SITE = 'https://niben.no/#/admin';
/** who's logged in here and how far this computer has got; the values both last had */
const KEY = 'nibify:niben';
const SHARED_KEY = 'nibify:niben-shared';
/** plays sent in one go (the server takes 2000) */
const LOT = 1000;
const FIRST_MS = 25_000;
/** how often it looks whether something here is new; and asks what's new there */
const LOOK_MS = 60_000;
const ASK_MS = 5 * 60_000;
const WAIT_MS = 30_000;

export type Trouble = '' | 'offline' | 'failed' | 'full' | 'loggedOut';
export const niben = $state<{ user: string | null; busy: boolean; at: number; left: number; trouble: Trouble }>({ user: null, busy: false, at: 0, left: 0, trouble: '' });

interface Here {
  key: string;
  user: string;
  after: number;
  revs: Record<string, number>;
}
const kept = <T>(key: string, or: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? or;
  } catch {
    return or;
  }
};
const keep = (key: string, v: unknown): void => {
  if (v === null) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(v));
};

class Refused extends Error {
  constructor(readonly status: number) {
    super(String(status));
  }
}

/** one saved thing: how this computer has it (undefined: it hasn't), and how it's given another */
interface Saved {
  read(): unknown;
  write(v: unknown): void;
  /** made one with theirs in its own way, when both have it */
  join?(shared: unknown, mine: unknown, theirs: unknown): unknown;
}
/** (each computer has its own: they're about the size of its screen) */
const OF_THIS_COMPUTER = ['perRow', 'perRowAlbums', 'rowsLinked', 'library', 'libraryDynamic'] as const;
function savedThings(spotify: SpotifyAdapter): Record<string, Saved> {
  const stored = (key: string): Saved => ({
    read: () => {
      try {
        return JSON.parse(spotify.stored(key) || 'null') ?? undefined;
      } catch {
        return undefined;
      }
    },
    write: (v) => {
      spotify.store(key, JSON.stringify(v));
      window.dispatchEvent(new Event(key));
    },
  });
  return {
    // (three places, and on a new computer compact fills them itself: they're taken as they are, not added together)
    pins: { ...stored('accueil:pins'), join: (was, mine, theirs) => (same(was, theirs) || (was !== undefined && !same(was, mine)) || !(theirs as unknown[]).length ? mine : theirs) },
    later: stored('accueil:later'),
    home: stored('accueil:settings'),
    settings: {
      read: () => {
        const all: Record<string, unknown> = $state.snapshot(settings);
        for (const k of OF_THIS_COMPUTER) delete all[k];
        return JSON.parse(JSON.stringify(all));
      },
      write: (v) => {
        const own = Object.fromEntries(OF_THIS_COMPUTER.map((k) => [k, settings[k]]));
        takeSettings({ ...(v as object), ...own } as Partial<ReturnType<typeof loadSettings>>);
      },
    },
  };
}
/** a setting this nibify doesn't know (the other computer's is newer) isn't one that was taken away here */
const withUnknown = (name: string, mine: unknown, shared: unknown): unknown => (name === 'settings' || name === 'home') && mine && shared ? { ...(shared as object), ...(mine as object) } : mine;

type Ask = (action: string, body: unknown, key?: string) => Promise<unknown>;
const askWith =
  (fetcher: typeof fetch): Ask =>
  async (action, body, key) => {
    const r = await fetcher(API + action, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Nibify-Key': key } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout?.(WAIT_MS),
    });
    if (!r.ok) throw new Refused(r.status);
    return r.json();
  };

interface Running {
  login(user: string, password: string): Promise<void>;
  logout(): Promise<void>;
  sync(): Promise<void>;
}
let running: Running | null = null;

/** What became of logging in, in words; '' when it went well. */
export async function logIn(user: string, password: string): Promise<string> {
  try {
    await running!.login(user, password);
    return '';
  } catch (e) {
    const status = e instanceof Refused ? e.status : 0;
    if (status === 401) return 'Wrong username or password.';
    if (status === 403) return 'That account isn’t approved yet.';
    if (status === 429) return 'Too many tries. Wait 15 minutes.';
    return navigator.onLine === false ? 'You’re offline.' : 'Couldn’t reach niben.no. Try again in a moment.';
  }
}
export const logOut = (): Promise<void> => running?.logout() ?? Promise.resolve();
export const syncNow = (): Promise<void> => running?.sync() ?? Promise.resolve();
/** for the Report (no name) */
export const nibenReport = (): string => (niben.user ? `logged in, ${niben.at ? `synced ${Math.round((Date.now() - niben.at) / 60_000)} min ago` : 'not synced yet'}${niben.trouble && `, ${niben.trouble}`}` : `not logged in${niben.trouble && ` (${niben.trouble})`}`);

export function startNiben(spotify: SpotifyAdapter, { fetcher = ((...a) => fetch(...a)) as typeof fetch, log = null as PlayLog | null, firstMs = FIRST_MS, lookMs = LOOK_MS } = {}): () => void {
  const ask = askWith(fetcher);
  const saved = savedThings(spotify);
  let here = kept<Here | null>(KEY, null);
  let shared = kept<Record<string, unknown>>(SHARED_KEY, {});
  niben.user = here?.user ?? null;
  let plays = log;
  /** plays not sent yet; null: that isn't known (as it starts, or after an import), so all are looked at */
  let fresh: Set<string> | null = null;
  /** what's being put in is this one's doing: not news */
  let own = false;
  let anyGone = true;

  const heard = (e: Event) => {
    if (own || !here) return;
    const came = (e as CustomEvent<{ k: string }[] | null>).detail;
    if (came?.length && fresh) for (const p of came) fresh.add(p.k);
    else if (!came?.length) fresh = null;
  };
  const theLog = () => (plays ??= hasLog() ? realLog() : null);
  const deleted = (e: Event) => {
    const it = theLog();
    if (!here || !it) return;
    const keys = (e as CustomEvent<string[]>).detail;
    // (told of once it's noted: a sync on its way meanwhile has read the notes already)
    void Promise.all([it.mark(keys, false), it.setGone(keys, true)]).then(() => (anyGone = true), () => {});
  };

  async function carryPlays(me: Here): Promise<void> {
    const it = theLog();
    if (!it) return;
    let gone: string[] = [];
    let more = true;
    let changed = false;
    try {
      while (here === me) {
        if (anyGone) {
          anyGone = false;
          gone = await it.gone();
        }
        // (again when an import came in meanwhile)
        let waiting = fresh;
        if (!waiting) {
          fresh = waiting = new Set();
          const [keys, sent] = await Promise.all([it.keys(), it.sent()]);
          for (const k of keys) if (!sent.has(k)) waiting.add(k);
        }
        if (!more && !waiting.size && !gone.length) break;
        const keys = [...waiting].slice(0, LOT);
        const left = gone.splice(0, LOT);
        niben.left = waiting.size;
        const got = (await ask('nibify_plays', { after: me.after, ...pack(await it.read(keys), left) }, me.key)) as Parcel & { after: number; more: boolean };
        if (here !== me) return;
        const news = unpack(got);
        // (put in, then noted, then the place moved on: stopped in between, it's only done once more)
        await it.put(news.plays);
        await it.take(news.gone);
        await it.mark([...keys, ...news.plays.map((p) => p.k)], true);
        await it.mark(news.gone, false);
        await it.setGone(left, false);
        for (const k of keys) waiting.delete(k);
        me.after = got.after;
        if (here === me) keep(KEY, me);
        changed ||= news.plays.length + news.gone.length > 0;
        more = got.more;
      }
    } catch (e) {
      anyGone = true;
      throw e;
    } finally {
      niben.left = 0;
      if (changed) {
        own = true;
        it.changed();
        own = false;
      }
    }
  }

  const mineOf = (name: string) => withUnknown(name, saved[name]!.read(), shared[name]);
  const changedHere = () => Object.keys(saved).filter((n) => mineOf(n) !== undefined && !same(mineOf(n), shared[n]));
  async function carrySaved(me: Here): Promise<void> {
    // (the first time what's there is asked for before anything is sent; and what came changed is sent back as one)
    for (let i = 0; i < 4; i++) {
      const set: Record<string, { value: string; base: number }> = {};
      for (const n of changedHere()) if (i || me.revs[n]) set[n] = { value: JSON.stringify(mineOf(n)), base: me.revs[n] ?? 0 };
      if (i && !Object.keys(set).length) return;
      const r = (await ask('nibify_saved', { have: me.revs, set }, me.key)) as { took: Record<string, number>; news: Record<string, { value: string; rev: number }> };
      if (here !== me) return;
      for (const [n, rev] of Object.entries(r.took)) {
        me.revs[n] = rev;
        shared[n] = JSON.parse(set[n]!.value);
      }
      for (const [n, { value, rev }] of Object.entries(r.news)) {
        if (!saved[n]) continue;
        const theirs: unknown = JSON.parse(value);
        const mine = mineOf(n);
        const both = mine === undefined ? theirs : (saved[n].join ?? merge)(shared[n], mine, theirs);
        me.revs[n] = rev;
        shared[n] = theirs;
        if (!same(both, mine)) saved[n].write(both);
      }
      keep(SHARED_KEY, shared);
      keep(KEY, me);
    }
  }

  function leave(trouble: Trouble): void {
    here = null;
    shared = {};
    fresh = null;
    anyGone = true;
    keep(KEY, null);
    keep(SHARED_KEY, null);
    void theLog()?.forget().catch(() => {});
    Object.assign(niben, { user: null, busy: false, at: 0, left: 0, trouble });
  }

  let now: Promise<void> | null = null;
  let asked = -Infinity;
  const sync = (): Promise<void> => (now ??= carry().finally(() => (now = null)));
  async function carry(): Promise<void> {
    const me = here;
    if (!me) return;
    asked = performance.now();
    niben.busy = true;
    try {
      await carrySaved(me);
      await carryPlays(me);
      if (here === me) Object.assign(niben, { at: Date.now(), trouble: '' });
    } catch (e) {
      if (here !== me) return;
      const status = e instanceof Refused ? e.status : 0;
      if (status === 401) return leave('loggedOut');
      if (!status) console.warn('nibify: niben.no', e);
      niben.trouble = navigator.onLine === false ? 'offline' : status === 507 ? 'full' : 'failed';
      // (not known what it got: all are looked at next time)
      fresh = null;
    } finally {
      niben.busy = false;
    }
  }

  running = {
    async login(username, password) {
      const device = /mac/i.test(navigator.platform) ? 'Mac' : /win/i.test(navigator.platform) ? 'Windows PC' : 'Computer';
      const r = (await ask('nibify_login', { username, password, device })) as { key: string; username: string };
      here = { key: r.key, user: r.username, after: 0, revs: {} };
      shared = {};
      fresh = null;
      keep(KEY, here);
      Object.assign(niben, { user: r.username, trouble: '', at: 0 });
      void sync();
    },
    async logout() {
      const key = here?.key;
      leave('');
      // (offline: this computer has let go of its key all the same; it can be taken away on niben.no)
      if (key) await ask('nibify_logout', {}, key).catch(() => {});
    },
    sync,
  };
  const mine = running;

  const look = () => {
    if (here && !now && (performance.now() - asked >= ASK_MS || ((fresh?.size || anyGone || changedHere().length) && performance.now() - asked >= lookMs - 1000))) void sync();
  };
  window.addEventListener('accueil:stats', heard);
  window.addEventListener('nibify:plays-gone', deleted);
  const first = setTimeout(() => void sync(), firstMs);
  const stop = every(look, lookMs);
  return () => {
    clearTimeout(first);
    stop();
    window.removeEventListener('accueil:stats', heard);
    window.removeEventListener('nibify:plays-gone', deleted);
    here = null;
    if (running === mine) running = null;
  };
}
