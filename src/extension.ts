// The Nibify extension, loaded by Spicetify on every page.
import { mount } from 'svelte';
import { ownHome } from './home';
import Arrival from './parts/Arrival.svelte';
import { createSpicetifyAdapter, spicetifyReady } from './spotify/spicetify';

function whenReady(start: () => void) {
  if (spicetifyReady()) start();
  else setTimeout(() => whenReady(start), 200);
}

whenReady(() => {
  const spotify = createSpicetifyAdapter();
  // For now Home always opens 2D. The 2D/3D switch (#5) makes this the last view used.
  ownHome(spotify, () => '2d');

  const host = document.createElement('div');
  host.id = 'nibify-arrival';
  document.body.appendChild(host);
  mount(Arrival, { target: host });
});
