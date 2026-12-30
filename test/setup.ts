// jsdom has no Web Animations, which Svelte transitions use. A stub that finishes at once is enough:
// tests check what is on screen before and after, not the motion in between.
if (!Element.prototype.animate) {
  Element.prototype.animate = function () {
    const animation = {
      onfinish: null as null | (() => void),
      cancel() {},
      pause() {},
      play() {},
      currentTime: 0,
      playState: 'finished',
      finished: Promise.resolve(),
    };
    queueMicrotask(() => animation.onfinish?.());
    return animation as unknown as Animation;
  };
}

// Nor does it lay anything out: what's watched for its size is told of once, as a browser does at first, and never changes.
globalThis.ResizeObserver ??= class {
  #on = new Set<Element>();
  constructor(private told: ResizeObserverCallback) {}
  observe(target: Element) {
    this.#on.add(target);
    queueMicrotask(() => {
      if (this.#on.has(target)) this.told([{ target, contentRect: target.getBoundingClientRect() } as ResizeObserverEntry], this);
    });
  }
  unobserve(target: Element) {
    this.#on.delete(target);
  }
  disconnect() {
    this.#on.clear();
  }
} as unknown as typeof ResizeObserver;
