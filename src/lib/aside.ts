// A thread of nibify's own beside the window's, started with the first thing asked of it: nothing on screen waits for what it
// works out. Where the window allows no such thread (its security rules, an old browser, the tests), or it doesn't answer,
// null: whoever asked then does it itself.

/** no answer in this long: it isn't coming */
const PATIENCE_MS = 4000;

export interface AsideThread<Ask, Answer> {
  /** What it made of this; null when that can't be. `move`: handed over whole, not copied */
  ask(what: Ask, move?: Transferable[]): Promise<Answer | null>;
  /** for the Report: whether it does its work there */
  where(): string;
}
/** `begin` starts it. It answers `{ id, done }` to each `{ id, … }` it's sent, within `patience` ms. */
export function asideThread<Ask extends object, Answer>(begin: () => Worker, patience = PATIENCE_MS): AsideThread<Ask, Answer> {
  let thread: Worker | null | undefined;
  let asked = 0;
  /** why not, where it can't be */
  let why = '';
  const waiting = new Map<number, (done: Answer | null) => void>();

  const giveUp = (reason: string) => {
    why = reason;
    thread?.terminate();
    thread = null;
    for (const done of [...waiting.values()]) done(null);
  };
  const start = (): Worker | null => {
    try {
      if (typeof Worker !== 'function') return ((why = 'no such threads here'), null);
      const w = begin();
      w.onmessage = (e: MessageEvent<{ id: number; done: Answer | null }>) => waiting.get(e.data.id)?.(e.data.done);
      w.onerror = () => giveUp('it could not start');
      return w;
    } catch (e) {
      why = String(e).slice(0, 120);
      return null;
    }
  };
  return {
    where: () => (thread === undefined ? 'none yet' : thread ? `on their own thread (${asked})` : `on the main one: ${why}`),
    ask(what, move = []) {
      if (thread === undefined) thread = start();
      const w = thread;
      if (!w) return Promise.resolve(null);
      const id = ++asked;
      return new Promise((resolve) => {
        const late = setTimeout(() => giveUp('it never answered'), patience);
        waiting.set(id, (done) => {
          clearTimeout(late);
          waiting.delete(id);
          resolve(done);
        });
        w.postMessage({ id, ...what }, move);
      });
    },
  };
}
