// The Nibify extension, loaded by Spicetify on every page.
import { mount } from 'svelte';
import fonts from './theme/fonts.css?inline';
import { ownHome } from './home';
import { startRoom } from './lib/room.svelte';
import Sidebar from './parts/Sidebar.svelte';
import { keepInRightPanel } from './spotify/panel';
import { createSpicetifyAdapter, spicetifyReady } from './spotify/spicetify';

function whenReady(start: () => void) {
  if (spicetifyReady()) start();
  else setTimeout(() => whenReady(start), 200);
}

whenReady(() => {
  const spotify = createSpicetifyAdapter();
  // For now Home always opens 2D. The 2D/3D switch (#5) makes this the last view used.
  ownHome(spotify, () => '2d');

  // The sidebar, in Spotify's right panel, the same in 2D and 3D. The theme hides the bottom bar and the library.
  // nibify's type (Fraunces, Manrope), bundled in as data URLs.
  const type = document.createElement('style');
  type.id = 'nibify-fonts';
  type.textContent = fonts;
  document.head.appendChild(type);

  document.body.classList.add('nibify');
  // the room takes the playing cover's colour, or the clock's (#6)
  startRoom(spotify);
  const host = document.createElement('div');
  host.id = 'nibify-sidebar';
  mount(Sidebar, { target: host, props: { spotify } });
  keepInRightPanel(host, { open: () => spotify.showNowPlayingPanel() });
});
