// The 2D view's long grids (compact's My albums) show 48 covers, then a "Show more (n left)" button. Spotify's own
// pages just load on as you scroll, so Nibify presses it for you when the end comes within a screen and a bit, and
// the theme keeps it out of sight. It's pressed once for each "n left": React keeps the same button and only changes
// what it says, so once for each button stopped at 144 covers, with the rest out of reach.
import { every } from '../lib/beat';
import { timed } from '../lib/lag';
const AHEAD = 1200;
// Putting them in takes a few frames, which shows only while the page moves: so as soon as you stand still, the next
// ones come from further off, and scrolling on finds them there.
const AHEAD_STILL = 4000;
const STILL_MS = 200;

export function startAutoMore({ everyMs = 250 } = {}): () => void {
  let pressed: { b: Element; said: string | null } | null = null;
  let moved = 0;
  const check = (ahead: number) => {
    // (the real one: not the still copy of the 2D view lying under a sleeve)
    const b = [...document.querySelectorAll<HTMLButtonElement>('.acc-more > button')].find((x) => !x.closest('.nib-home-under'));
    if (pressed && (pressed.b !== b || pressed.said !== b.textContent)) pressed = null;
    if (!b || pressed || b.getBoundingClientRect().top > innerHeight + ahead) return;
    pressed = { b, said: b.textContent };
    b.click();
  };
  const onscroll = () => {
    moved = performance.now();
    check(AHEAD);
  };
  const ontime = () => {
    if (!document.hidden) check(performance.now() - moved > STILL_MS ? AHEAD_STILL : AHEAD);
  };
  const timer = every(timed('2D: loading more', ontime), everyMs);
  document.addEventListener('scroll', onscroll, { capture: true, passive: true });
  return () => {
    timer();
    document.removeEventListener('scroll', onscroll, { capture: true });
  };
}
