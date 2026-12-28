// The 2D view's long grids (compact's My albums) show 48 covers, then a "Show more (n left)" button. Spotify's own
// pages just load on as you scroll, so Nibify presses it for you when the end comes within a screen and a bit, and
// the theme keeps it out of sight. It's pressed once for each "n left": React keeps the same button and only changes
// what it says, so once for each button stopped at 144 covers, with the rest out of reach.
import { timed } from '../lib/lag';
const AHEAD = 1200;

export function startAutoMore({ everyMs = 300 } = {}): () => void {
  let pressed: { b: Element; said: string | null } | null = null;
  const check = () => {
    // (the real one: not the still copy of the 2D view lying under a sleeve)
    const b = [...document.querySelectorAll<HTMLButtonElement>('.acc-more > button')].find((x) => !x.closest('.nib-home-under'));
    if (pressed && (pressed.b !== b || pressed.said !== b.textContent)) pressed = null;
    if (!b || pressed || b.getBoundingClientRect().top > innerHeight + AHEAD) return;
    pressed = { b, said: b.textContent };
    b.click();
  };
  const timer = setInterval(timed('2D: loading more', check), everyMs);
  document.addEventListener('scroll', check, { capture: true, passive: true });
  return () => {
    clearInterval(timer);
    document.removeEventListener('scroll', check, { capture: true });
  };
}
