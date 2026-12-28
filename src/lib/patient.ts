// Something read from Spotify for a panel that's open, on a line that may be bad. What fails is asked for again by
// itself, a few times (the panel says so meanwhile, without blinking); what takes very long counts as failed too, but is
// taken all the same if it comes after all: a huge playlist may need it. The 2D view's own pages do the same (useAsync
// in its index.js).

export const SLOW_MS = 20_000;
export const AGAIN_MS = [4_000, 12_000, 40_000];

export interface Patient {
  /** ask anew, now: "Try again" was pressed, or the network is back */
  again(): void;
  stop(): void;
}

/** @param fresh asks Spotify anew, not what was kept (kept, an answer that never comes would never come again) */
export function patiently<T>(ask: (fresh: boolean) => Promise<T>, { got, failed }: { got: (it: T) => void; failed: () => void }): Patient {
  let over = false;
  let asked = 0;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const go = (fresh: boolean) => {
    const mine = ++asked;
    clearTimeout(timer);
    timer = setTimeout(failed, SLOW_MS);
    ask(fresh).then(
      (it) => {
        if (over) return;
        stop();
        got(it);
      },
      () => {
        if (over || mine !== asked) return;
        clearTimeout(timer);
        failed();
        if (tries < AGAIN_MS.length) timer = setTimeout(go, AGAIN_MS[tries++], true);
      },
    );
  };
  const stop = () => {
    over = true;
    clearTimeout(timer);
  };
  go(false);
  return {
    again: () => {
      if (over) return;
      tries = 0;
      go(true);
    },
    stop,
  };
}
