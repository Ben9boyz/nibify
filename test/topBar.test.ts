import { afterEach, expect, it } from 'vitest';
import { homeChanged, ownHome } from '../src/home';
import { setHome } from '../src/lib/settings.svelte';
import { createFakeSpotify } from '../src/spotify/fake';
import { startTopBar, topBarReport } from '../src/topBar';

let stop: (() => void) | undefined;
afterEach(() => stop?.());

const at = (sel: string, left: number, width: number) => {
  document.querySelector(sel)!.getBoundingClientRect = () => ({ left, right: left + width, width, top: 8, height: 40 }) as DOMRect;
};
const has = (sel: string, name: string) => document.querySelector(sel)!.classList.contains(name);

it('makes one row of every button up there, whoever made it, and leaves the arrows, the search and what says something', () => {
  document.body.innerHTML = `<div id="global-nav-bar"><div><button id="back"><svg></svg></button><button id="home" class="custom-navlink custom-navlinks-active"><svg></svg></button><button id="nibify-podcasts"><svg></svg></button></div>
    <form><button id="clear"><svg></svg></button></form>
    <div id="right"><button id="bell"><svg></svg></button><button id="studio"><svg></svg>Studio</button><button id="friends"><svg></svg></button><span id="nibify-settings"><button id="gear"><svg></svg></button></span><button data-testid="user-widget-link"><img /></button></div></div>`;
  at('form', 500, 400);
  at('#back', 40, 32);
  at('#bell', 1200, 32);
  at('#studio', 1240, 90);
  at('#friends', 1340, 32);
  stop = startTopBar({ windows: true });
  expect(['#back', '#home', '#nibify-podcasts', '#clear', '#bell', '#studio', '#friends', '#gear'].filter((s) => has(s, 'nib-top-round'))).toEqual(['#home', '#nibify-podcasts', '#bell', '#friends']);
  expect(has('#home', 'nib-top-on')).toBe(true);
  expect(has('#bell', 'nib-top-on')).toBe(false);
  expect(has('[data-testid="user-widget-link"]', 'nib-top-me')).toBe(true);
  expect(has('#right', 'nib-top-row')).toBe(true);
  expect(document.body.classList.contains('nib-win')).toBe(true);
  expect(topBarReport()).toContain('button 1200,8 32×40');
  stop();
  stop = undefined;
  expect(document.querySelector('.nib-top-round, .nib-top-me, .nib-top-row, .nib-win')).toBeNull();
});

it("leaves the window's corner alone where it isn't Windows'", () => {
  document.body.innerHTML = '';
  stop = startTopBar({ windows: false });
  expect(document.body.classList.contains('nib-win')).toBe(false);
});

it("has one Home, Spotify's beside its search, which opens the Home that's chosen", () => {
  document.body.innerHTML = `<div id="global-nav-bar"><div><button id="twoD" class="custom-navlink" aria-label="Accueil"><svg></svg></button><button id="shelf" class="custom-navlink" aria-label="CD Shelf"><svg></svg></button></div>
    <div class="main-globalNav-searchContainer"><button id="home" aria-label="Home"><svg></svg></button><form></form></div></div>`;
  const spotify = createFakeSpotify({ start: '/search' });
  const home = document.querySelector<HTMLElement>('#home')!;
  home.onclick = () => spotify.navigate('/');
  const offHome = ownHome(spotify);
  const offBar = startTopBar({ windows: false, spotify });
  stop = () => (offBar(), offHome(), setHome('nibify'));
  expect([has('#twoD', 'nib-top-gone'), has('#shelf', 'nib-top-gone'), has('#home', 'nib-top-round'), has('#home', 'nib-top-on')]).toEqual([true, false, true, false]);
  home.click();
  // (straight there: Spotify's own Home isn't built on the way)
  expect(spotify.pages()).toEqual(['/search', '/accueil']);
  expect(has('#home', 'nib-top-on')).toBe(true);
  setHome('spotify');
  homeChanged(spotify);
  expect(has('#home', 'nib-top-on')).toBe(true);
  spotify.navigate('/search');
  expect(has('#home', 'nib-top-on')).toBe(false);
  home.click();
  expect(spotify.location()).toBe('/');
});
