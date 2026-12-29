// Podcasts & audiobooks, a button in Spotify's top bar just right of the 3D shelf's CD, made as that one is. The 2D view
// had two large headings for it instead, Music and Podcasts, over everything. Pressed there, it goes back to the music.
import { VIEW_PATHS } from './home';
import { every } from './lib/beat';
import { timed } from './lib/lag';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

/** where the 2D view shows podcasts (vendor accueil's NIB_PODCASTS) */
export const PODCASTS = `${VIEW_PATHS['2d']}/podcasts`;
/** the buttons Spicetify makes for the views, the shelf's the last of them; else it by its name */
const VIEWS = '.custom-navlink, .Root__globalNav button[aria-label="CD Shelf"], #global-nav-bar button[aria-label="CD Shelf"]';
const LINE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"';
const ICON = `<svg viewBox="0 0 24 24" ${LINE} aria-hidden="true"><path d="M7.2 16.300a7 7 0 1 1 9.600 0M9.500 12.700a3 3 0 1 1 5 0"/><path d="M12 14.500v5.500" stroke-width="3.400"/></svg>`;

let put = '(not yet)';
/** Where the button stands, for the Report. */
export const podcastsReport = (): string => put;

export function startPodcasts(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const button = document.createElement('button');
  button.id = 'nibify-podcasts';
  button.type = 'button';
  button.setAttribute('aria-label', 'Podcasts & audiobooks');
  button.title = 'Podcasts & audiobooks';
  button.innerHTML = `<span class="icon">${ICON}</span>`;
  const there = () => spotify.location().startsWith(PODCASTS);
  button.addEventListener('click', () => spotify.navigate(there() ? VIEW_PATHS['2d'] : PODCASTS));
  const place = () => {
    const shelf = [...document.querySelectorAll<HTMLElement>(VIEWS)].at(-1);
    // (without it, before nibify's own at the right: podcasts have no other way in)
    const own = document.querySelector('#nibify-settings');
    // (as Spicetify's are: whatever this Spotify's round buttons look like)
    const look = shelf ? [...shelf.classList].filter((c) => !/active|custom-navlink/i.test(c)).join(' ') : '';
    if (button.className !== look) button.className = look;
    put = shelf ? 'after the shelf\'s' : own ? 'before the settings' : 'nowhere';
    if (shelf) {
      if (shelf.nextElementSibling !== button) shelf.after(button);
    } else if (own) {
      if (own.previousElementSibling !== button) own.before(button);
    } else button.remove();
  };
  const mark = () => (there() ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current'));
  place();
  mark();
  const off = spotify.onNavigate(mark);
  const timer = every(timed('keeping parts in place', place), everyMs);
  return () => {
    timer();
    off();
    button.remove();
  };
}
