// To measure without making the browser lay the page out for it. A box asked for in the middle of a change (as the words of
// a song come in) has it lay out Spotify's half-changed page there and then, and again at the end of the frame: 66 ms of a
// 70 ms standstill in the owner's report. Asked just after the frame's own layout, before it's painted, it costs nothing.

/** Runs `read` once `el` has been laid out, within the same frame. The answer calls it off. */
export function afterLayout(el: Element, read: () => void): () => void {
  if (typeof ResizeObserver !== 'function') {
    read();
    return () => {};
  }
  // (one just asked to look is told once, right after the next layout)
  const once = new ResizeObserver(() => {
    once.disconnect();
    read();
  });
  once.observe(el);
  return () => once.disconnect();
}
