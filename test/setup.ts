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
