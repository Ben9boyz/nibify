// The one ⚙ (Settings: the room, the 2D view and the 3D shelf), in Spotify's top bar just before the profile button,
// kept there as React redraws the bar. Without a profile button to find, it floats at the window's top right.
import { mount, unmount } from 'svelte';
import SettingsButton from './parts/SettingsButton.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepBefore } from './spotify/keep';

/** the profile button: Spotify marks it; older Spotify has only its class */
const PROFILE = ['[data-testid="user-widget-link"]', '.main-userWidget-box', 'button[data-testid="user-widget-avatar"]'];
export const profile = () => PROFILE.map((s) => document.querySelector(s)).find(Boolean) ?? null;

export function startSettingsButton(spotify: SpotifyAdapter, { everyMs = 500 } = {}): Unsubscribe {
  const host = document.createElement('div');
  host.id = 'nibify-settings';
  const app = mount(SettingsButton, { target: host, props: { spotify } });
  const stop = keepBefore(host, profile, { everyMs, placed: (found) => host.classList.toggle('floating', !found) });
  return () => {
    stop();
    void unmount(app);
  };
}
