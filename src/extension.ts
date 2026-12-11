// The Nibify extension, loaded by Spicetify on every page.
import { mount } from 'svelte';
import { ownHome } from './home';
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
  document.body.classList.add('nibify');
  const host = document.createElement('div');
  host.id = 'nibify-sidebar';
  mount(Sidebar, { target: host, props: { spotify } });
  keepInRightPanel(host, { open: () => spotify.showNowPlayingPanel() });
});
