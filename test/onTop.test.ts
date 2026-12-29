// What lies over the page (src/lib/onTop.ts): only what can be seen.
import { onTop, shows } from '../src/lib/onTop';

afterEach(() => vi.restoreAllMocks());

it("Spotify's hidden “Welcome to Studio” window isn't on top of anything; once it shows, it is", () => {
  document.body.innerHTML = '<div id="outer"><div id="studio" role="dialog" aria-modal="true" aria-label="Welcome to Studio"></div></div>';
  const studio = document.querySelector<HTMLElement>('#studio')!;
  let hidden = true;
  // (jsdom has no checkVisibility: as Chromium answers for visibility: hidden, when asked about it)
  studio.checkVisibility = (o) => !(hidden && o?.visibilityProperty);
  expect(onTop()).toBeNull();
  expect(shows('[aria-modal="true"]')).toBeNull();
  hidden = false;
  expect(onTop()).toBe(studio);
});
