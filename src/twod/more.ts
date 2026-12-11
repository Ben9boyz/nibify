// The 2D view's long grids (compact's My albums) show 48 covers, then a "Show more (n left)" button. Spotify's own
// pages just load on as you scroll, so Nibify presses it for you when the end comes within a screen and a bit, and
// the theme keeps it out of sight. Each button is pressed once; React puts a new one after the next covers.
const AHEAD = 1200;

export function startAutoMore({ everyMs = 300 } = {}): () => void {
  const pressed = new WeakSet<Element>();
  const check = () => {
    const b = document.querySelector<HTMLButtonElement>('.acc-more > button');
    if (!b || pressed.has(b) || b.getBoundingClientRect().top > innerHeight + AHEAD) return;
    pressed.add(b);
    b.click();
  };
  const timer = setInterval(check, everyMs);
  document.addEventListener('scroll', check, { capture: true, passive: true });
  return () => {
    clearInterval(timer);
    document.removeEventListener('scroll', check, { capture: true });
  };
}
