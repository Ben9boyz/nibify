// The 2D view's long grids (compact's My albums) show 48 covers, then a "Show more (n left)" button. Spotify's own
// pages just load on as you scroll, so Nibify presses it for you when the end comes within a screen and a bit, and
// the theme keeps it out of sight. Each button is pressed once; React puts a new one after the next covers.
import { timed } from '../lib/lag';
const AHEAD = 1200;

export function startAutoMore({ everyMs = 300 } = {}): () => void {
  const pressed = new WeakSet<Element>();
  const check = () => {
    // (the real one: not the still copy of the 2D view lying under a sleeve)
    const b = [...document.querySelectorAll<HTMLButtonElement>('.acc-more > button')].find((x) => !x.closest('.nib-home-under'));
    if (!b || pressed.has(b) || b.getBoundingClientRect().top > innerHeight + AHEAD) return;
    pressed.add(b);
    b.click();
  };
  const timer = setInterval(timed('2D: loading more', check), everyMs);
  document.addEventListener('scroll', check, { capture: true, passive: true });
  return () => {
    clearInterval(timer);
    document.removeEventListener('scroll', check, { capture: true });
  };
}
