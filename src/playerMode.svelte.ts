// Where the player is (Tune the room → Player), kept as the setting says:
//  - the Nibify sidebar (as before): Spotify's bottom bar hidden, the sidebar over Spotify's right panel (panel.ts)
//  - Spotify's bottom bar: the bar shows (body.nib-bar), nibify's record turns in place of its album art, the 2D/3D
//    switch and ⚙ sit in it, and the right panel is Spotify's own
import { mount, unmount } from 'svelte';
import { settings } from './lib/settings.svelte';
import BarRecord from './parts/BarRecord.svelte';
import BarTools from './parts/BarTools.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';
import { keepInside } from './spotify/keep';
import { keepInRightPanel } from './spotify/panel';

const BAR = '.Root__now-playing-bar, footer[data-testid="now-playing-bar"]';
/** the bar's album art: Spicetify's class first, else the cover button Spotify marks */
const COVER = [`:is(${BAR}) .main-nowPlayingWidget-coverArt`, `:is(${BAR}) [data-testid="cover-art-button"]`];
const coverSpot = () => document.querySelector(COVER[0]!) ?? document.querySelector(COVER[1]!);
/** the bar's right-hand controls */
const EXTRAS = `:is(${BAR}) .main-nowPlayingBar-extraControls, :is(${BAR}) .main-nowPlayingBar-right`;

export interface PlayerModeOptions {
  /** the sidebar's host */
  sidebar: HTMLElement;
  openPanel: () => void;
  everyMs?: number;
}

function startBar(spotify: SpotifyAdapter, everyMs: number): Unsubscribe {
  document.body.classList.add('nib-bar');
  const parts = [
    { Part: BarRecord, cls: 'nib-bar-record-host', find: coverSpot, first: false },
    { Part: BarTools, cls: 'nib-bar-tools-host', find: () => document.querySelector(EXTRAS), first: true },
  ].map(({ Part, cls, find, first }) => {
    const host = document.createElement('span');
    host.className = cls;
    const app = mount(Part, { target: host, props: { spotify } });
    const stop = keepInside(host, find, { first, everyMs });
    return () => {
      stop();
      void unmount(app);
    };
  });
  return () => {
    parts.forEach((stop) => stop());
    document.body.classList.remove('nib-bar');
  };
}

export function startPlayerMode(spotify: SpotifyAdapter, { sidebar, openPanel, everyMs = 500 }: PlayerModeOptions): Unsubscribe {
  return $effect.root(() => {
    $effect(() =>
      settings.player === 'bar' ? startBar(spotify, everyMs) : keepInRightPanel(sidebar, { open: openPanel, everyMs }),
    );
  });
}
