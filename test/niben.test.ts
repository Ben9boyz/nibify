import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { createFakeSpotify } from '../src/spotify/fake';
import { logIn, logOut, niben, startNiben, syncNow } from '../src/lib/niben.svelte';
import { pack, unpack, type Parcel, type Play, type PlayLog } from '../src/lib/nibenPlays';
import { loadSettings, save, settings } from '../src/lib/settings.svelte';
import NibenTab from '../src/parts/NibenTab.svelte';

const play = (n: string, sec: number, more: Partial<Play> = {}): Play => ({ k: `spotify:track:${n}@${sec}`, t: sec * 1000 + 7, ms: 1000, u: `spotify:track:${n}`, ty: 'track', n, an: ['X'], a: ['spotify:artist:x'], al: 'spotify:album:a', aln: 'A', img: '', d: 2000, c: '', cn: '', s: false, src: 'live', ...more });

/** one computer's log, in memory */
function memoryLog(plays: Play[] = []) {
  const log = new Map(plays.map((p) => [p.k, p]));
  let [sent, gone] = [new Set<string>(), new Set<string>()];
  const set = (s: Set<string>, keys: string[], on: boolean) => keys.forEach((k) => (on ? s.add(k) : s.delete(k)));
  const it: PlayLog = {
    keys: async () => [...log.keys()],
    read: async (keys) => keys.flatMap((k) => log.get(k) ?? []),
    put: async (list) => list.forEach((p) => log.set(p.k, p)),
    take: async (keys) => keys.forEach((k) => log.delete(k)),
    changed: () => void window.dispatchEvent(new CustomEvent('accueil:stats', { detail: [] })),
    sent: async () => new Set(sent),
    mark: async (keys, on) => set(sent, keys, on),
    gone: async () => [...gone],
    setGone: async (keys, on) => set(gone, keys, on),
    forget: async () => void ([sent, gone] = [new Set(), new Set()]),
  };
  return Object.assign(it, {
    log,
    hear(p: Play) {
      log.set(p.k, p);
      window.dispatchEvent(new CustomEvent('accueil:stats', { detail: [p] }));
    },
    delete(k: string) {
      log.delete(k);
      window.dispatchEvent(new CustomEvent('nibify:plays-gone', { detail: [k] }));
      window.dispatchEvent(new CustomEvent('accueil:stats', { detail: [] }));
    },
  });
}

/** niben.no, as public/_nibify.inc.php answers */
function server() {
  const rows: { seq: number; key: string; p: Play; k: string; gone: boolean }[] = [];
  const docs: Record<string, { value: string; rev: number }> = {};
  const keys = new Set<string>();
  const asked: string[] = [];
  let [seq, made] = [0, 0];
  let down = false;
  const drop = (k: string) => rows.splice(0, rows.length, ...rows.filter((r) => r.k !== k));
  const answer = (action: string, b: any, key: string | undefined): [number, unknown] => {
    if (action === 'nibify_login') {
      if (b.password !== 'right') return [401, {}];
      const k = `key${++made}`;
      keys.add(k);
      return [200, { key: k, username: b.username }];
    }
    if (!key || !keys.has(key)) return [401, {}];
    if (action === 'nibify_logout') return keys.delete(key), [200, {}];
    if (action === 'nibify_plays') {
      const got = unpack(b as Parcel);
      for (const k of got.gone) drop(k), rows.push({ seq: ++seq, key, p: play('', 0, { u: k.split('@')[0] }), k, gone: true });
      for (const p of got.plays) if (!rows.some((r) => r.k === p.k && !r.gone)) drop(p.k), rows.push({ seq: ++seq, key, p, k: p.k, gone: false });
      const news = rows.filter((r) => r.seq > b.after && r.key !== key);
      return [200, { after: seq, more: false, ...pack(news.filter((r) => !r.gone).map((r) => r.p), news.filter((r) => r.gone).map((r) => r.k)) }];
    }
    const took: Record<string, number> = {};
    const news: typeof docs = {};
    for (const [n, v] of Object.entries<any>(b.set)) {
      if (v.base !== (docs[n]?.rev ?? 0)) continue;
      docs[n] = { value: v.value, rev: v.base + 1 };
      took[n] = v.base + 1;
    }
    for (const [n, d] of Object.entries(docs)) if (!took[n] && (b.have[n] !== d.rev || b.set[n])) news[n] = d;
    return [200, { took, news }];
  };
  const fetcher = (async (url: string, init: RequestInit) => {
    const action = String(url).split('action=')[1]!;
    asked.push(action);
    if (down) throw new TypeError('Failed to fetch');
    const [status, body] = answer(action, JSON.parse(String(init.body)), (init.headers as Record<string, string>)['X-Nibify-Key']);
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { fetcher, rows, docs, keys, asked, down: (v: boolean) => (down = v) };
}

const heldBy = (log: ReturnType<typeof memoryLog>) => [...log.log.keys()].sort();
let stop = () => {};
beforeEach(() => {
  localStorage.clear();
  Object.assign(settings, loadSettings());
});
afterEach(() => {
  stop();
  Object.assign(niben, { user: null, busy: false, at: 0, left: 0, trouble: '' });
  vi.restoreAllMocks();
});
/** this window becomes another computer (each has its own storage) */
function computer(site: ReturnType<typeof server>, log = memoryLog()) {
  const spotify = createFakeSpotify();
  let storage: Record<string, string> = {};
  return {
    log,
    spotify,
    on() {
      stop();
      localStorage.clear();
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      Object.assign(settings, loadSettings());
      const end = startNiben(spotify, { fetcher: site.fetcher, log, firstMs: 1e8, lookMs: 1e8 });
      stop = () => {
        storage = { ...localStorage };
        end();
        stop = () => {};
      };
    },
  };
}
const enter = async () => {
  expect(await logIn('me', 'right')).toBe('');
  await syncNow();
};

describe('niben.no', () => {
  it('is asked nothing while logged out', async () => {
    const site = server();
    const pc = computer(site);
    pc.on();
    pc.log.hear(play('a', 1_700_000_000));
    await syncNow();
    expect(site.asked).toEqual([]);
  });

  it('says why it couldn’t log in, and never keeps the password', async () => {
    const site = server();
    computer(site).on();
    expect(await logIn('me', 'wrong')).toBe('Wrong username or password.');
    expect(niben.user).toBeNull();
    await enter();
    expect(niben.user).toBe('me');
    expect(JSON.stringify({ ...localStorage })).not.toContain('right');
  });

  it('shares plays between two computers, new and deleted, each once', async () => {
    const site = server();
    const [a, b, c] = [play('a', 1_700_000_000), play('b', 1_700_000_100, { s: true }), play('c', 1_700_000_200)];
    const pc = computer(site, memoryLog([a, b]));
    const mac = computer(site, memoryLog([c]));
    pc.on();
    await enter();
    mac.on();
    await enter();
    expect(heldBy(mac.log)).toEqual([a.k, b.k, c.k]);
    expect(mac.log.log.get(b.k)).toEqual(b);
    mac.log.delete(a.k);
    await new Promise((r) => setTimeout(r));
    mac.log.hear(play('d', 1_700_000_300));
    await syncNow();
    pc.on();
    await syncNow();
    expect(heldBy(pc.log)).toEqual([b.k, c.k, 'spotify:track:d@1700000300']);
    expect(site.rows.filter((r) => !r.gone)).toHaveLength(3);
  });

  it('deletes nothing on niben.no when this computer’s log is lost: it comes back', async () => {
    const site = server();
    const a = play('a', 1_700_000_000);
    const pc = computer(site, memoryLog([a]));
    pc.on();
    await enter();
    const anew = computer(site);
    anew.on();
    await enter();
    expect(heldBy(anew.log)).toEqual([a.k]);
  });

  it('keeps trying after being offline, and loses nothing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const site = server();
    const pc = computer(site);
    pc.on();
    await enter();
    site.down(true);
    pc.log.hear(play('a', 1_700_000_000));
    await syncNow();
    expect([niben.user, niben.trouble]).toEqual(['me', 'failed']);
    site.down(false);
    await syncNow();
    expect(niben.trouble).toBe('');
    expect(site.rows).toHaveLength(1);
  });

  it('shares pins and settings, but not what is about this computer’s screen', async () => {
    const site = server();
    const pc = computer(site);
    pc.on();
    pc.spotify.store('accueil:pins', '["a","b"]');
    pc.spotify.store('accueil:later', '[{"uri":"x"}]');
    settings.look = 'tide';
    settings.perRow = 9;
    save();
    await enter();
    expect(site.docs.settings!.value).not.toContain('perRow');
    const mac = computer(site);
    mac.on();
    mac.spotify.store('accueil:pins', '["b","c"]');
    mac.spotify.store('accueil:later', '[{"uri":"y"}]');
    const wide = settings.perRow;
    await enter();
    expect(JSON.parse(mac.spotify.stored('accueil:pins')!)).toEqual(['a', 'b']);
    expect(JSON.parse(mac.spotify.stored('accueil:later')!)).toEqual([{ uri: 'x' }, { uri: 'y' }]);
    expect([settings.look, settings.perRow]).toEqual(['tide', wide]);
    mac.spotify.store('accueil:pins', '["c"]');
    await syncNow();
    pc.on();
    await syncNow();
    expect(JSON.parse(pc.spotify.stored('accueil:pins')!)).toEqual(['c']);
    expect(settings.perRow).toBe(9);
    // nothing new: nothing sent
    const rev = site.docs.settings!.rev;
    await syncNow();
    expect(site.docs.settings!.rev).toBe(rev);
  });

  it('lets go of everything of niben.no’s when logged out, here or there, and nothing of its own', async () => {
    const site = server();
    const pc = computer(site, memoryLog([play('a', 1_700_000_000)]));
    pc.on();
    await enter();
    await logOut();
    expect(site.keys.size).toBe(0);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('nibify:niben'))).toEqual([]);
    await enter();
    site.keys.clear();
    await syncNow();
    expect([niben.user, niben.trouble]).toEqual([null, 'loggedOut']);
    expect(pc.log.log.size).toBe(1);
  });
});

describe('Settings → Cloud sync', () => {
  it('logs in with Enter, says what went wrong, and shows who is logged in', async () => {
    let answer = 'Wrong username or password.';
    const login = vi.fn(async () => answer);
    render(NibenTab, { login });
    const button = screen.getByRole('button', { name: 'Log in' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await fireEvent.input(screen.getByLabelText('Username'), { target: { value: ' me ' } });
    await fireEvent.input(screen.getByLabelText('Password'), { target: { value: 'pw' } });
    await fireEvent.submit(button.closest('form')!);
    expect(login).toHaveBeenCalledWith('me', 'pw');
    expect((await screen.findByRole('alert')).textContent).toBe(answer);
    answer = '';
    Object.assign(niben, { user: 'me', at: Date.now() });
    flushSync();
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Synced just now.');
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
  });
});
