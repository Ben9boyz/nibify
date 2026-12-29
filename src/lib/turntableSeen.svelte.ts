// Whether the record is to be seen turning in the Now Playing panel (its turntable, or its cover with the record beside it),
// not a Canvas: the bottom bar needs no second one then (parts/BarRecord; the owner's ask).
export const turntable = $state({
  /** it's in the open panel */
  there: false,
  /** a Canvas plays in its place */
  canvas: false,
});

/** Watches the panel's turntable, `el`: there while it has any size, scrolled away or not. */
export function watchTurntable(el: Element): () => void {
  if (typeof IntersectionObserver !== 'function') {
    turntable.there = true;
    return () => (turntable.there = false);
  }
  // (told by the browser after a layout it does anyway, and as the panel closes or is taken away)
  const seen = new IntersectionObserver((e) => (turntable.there = e.at(-1)!.boundingClientRect.width > 0));
  seen.observe(el);
  return () => {
    seen.disconnect();
    turntable.there = false;
  };
}
