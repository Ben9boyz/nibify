// The 2D/3D switch's crossfade (#5): Spotify's main view fades out, the page changes while it can't be seen, and
// the new one fades in; about 300 ms in all. The fading is nibify.css's (body.nib-fade); this only times it.

let turn = 0;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function crossfade(go: () => void, { ms = 300, reducedMotion = prefersReducedMotion() } = {}): Promise<void> {
  const mine = ++turn;
  const body = document.body;
  if (reducedMotion) {
    go();
    return Promise.resolve();
  }
  body.classList.add('nib-fade');
  return wait(ms / 2).then(async () => {
    if (mine !== turn) return; // a later switch took over
    go();
    // (give Spotify a moment to put the new page up before it shows)
    await wait(ms / 4);
    if (mine === turn) body.classList.remove('nib-fade');
  });
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
