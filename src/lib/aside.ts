// A thread of nibify's own beside the window's, started with the first thing asked of it: nothing on screen waits for what it
// works out. Where the window allows no such thread (its security rules, an old browser, the tests), or it doesn't answer,
// null: whoever asked then does it itself. One late answer is only that (the computer was busy: the owner's Report had the
// covers on the window's own thread for the rest of the day after one): the thread is given up when none come at all.

/** no answer in this long: whoever asked does it itself */
const PATIENCE_MS = 4000;
/** the window itself may have stood still for as long, the answer lying there unread: a moment more to read it */
const READ_MS = 60;
/** so many in a row without an answer: another thread is begun, and in the end none */
const MISSES = 3;
const BEGUN = 3;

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
  let missed = 0;
  let late = 0;
  let begun = 0;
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
    begun++;
    missed = 0;
    try {
      if (typeof Worker !== 'function') return ((why = 'no such threads here'), null);
      const w = begin();
      w.onmessage = (e: MessageEvent<{ id: number; done: Answer | null }>) => {
        // (one that's come too late tells all the same that it's alive)
        missed = 0;
        waiting.get(e.data.id)?.(e.data.done);
      };
      w.onerror = () => thread === w && giveUp('it could not start');
      return w;
    } catch (e) {
      why = String(e).slice(0, 120);
      return null;
    }
  };
  const miss = (id: number) => {
    const done = waiting.get(id);
    if (!done) return;
    late++;
    if (++missed >= MISSES) {
      giveUp('it never answered');
      // (it answered before, or hasn't had its chances: the next thing asked begins another)
      if (begun < BEGUN) thread = undefined;
    } else done(null);
  };
  return {
    where: () => (thread === undefined ? 'none yet' : thread ? `on their own thread (${asked}${late ? `, ${late} too late` : ''}${begun > 1 ? `, begun ${begun} times` : ''})` : `on the main one: ${why}`),
    ask(what, move = []) {
      if (thread === undefined) thread = start();
      const w = thread;
      if (!w) return Promise.resolve(null);
      const id = ++asked;
      return new Promise((resolve) => {
        let wait = setTimeout(() => (wait = setTimeout(() => miss(id), READ_MS)), patience);
        waiting.set(id, (done) => {
          clearTimeout(wait);
          waiting.delete(id);
          resolve(done);
        });
        w.postMessage({ id, ...what }, move);
      });
    },
  };
}
