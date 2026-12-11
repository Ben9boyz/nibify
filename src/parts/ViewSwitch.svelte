<!--
  The 2D/3D switch (#5): a house (2D, the room you live in) and a CD player (3D, the shelf) on a glass pill, a
  brass thumb sliding under the one that's on; the player's disc turns while it's on. The main view crossfades to the
  other view, which Home opens from now on. In Spotify's top bar, beside ⚙.
-->
<script lang="ts">
  import { crossfade } from '../lib/crossfade';
  import { settings, setView } from '../lib/settings.svelte';
  import { VIEW_PATHS, type View } from '../home';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon, { type IconName } from './Icon.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  const show = (view: View) => {
    setView(view);
    if (spotify.location() !== VIEW_PATHS[view]) void crossfade(() => spotify.navigate(VIEW_PATHS[view]));
  };
  const VIEWS: [View, string, string, IconName][] = [
    ['2d', '2D', '2D: the room, your covers on the wall', 'house'],
    ['3d', '3D', '3D: the CD shelf', 'cdplayer'],
  ];
</script>

<div class="views" role="group" aria-label="View" data-on={settings.view}>
  {#each VIEWS as [v, label, about, icon] (v)}
    <button type="button" aria-pressed={settings.view === v} aria-label={label} onclick={() => show(v)} title={about}><Icon name={icon} size={18} /></button>
  {/each}
</div>

<style>
  .views {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 3px;
    border-radius: 999px;
    background: var(--nib-glass);
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .views::before {
    content: '';
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc(50% - 3px);
    border-radius: 999px;
    background: var(--nib-brass);
    transition: transform 300ms cubic-bezier(0.3, 0.9, 0.3, 1);
  }
  .views[data-on='3d']::before {
    transform: translateX(100%);
  }
  .views button {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 40px;
    padding: 4px 12px;
    border: 0;
    background: none;
    color: var(--nib-muted);
    font: 700 13px/1.2 'Manrope', sans-serif;
    letter-spacing: 0.04em;
    cursor: pointer;
    transition: color 300ms;
  }
  .views button:hover {
    color: var(--nib-ink);
  }
  .views button[aria-pressed='true'] {
    color: var(--nib-on-brass);
  }
  /* the CD player's disc turns while 3D is on */
  .views button :global(.disc) {
    transform-box: view-box;
    transform-origin: 9.5px 12px;
  }
  .views button[aria-pressed='true'] :global(.disc) {
    animation: turn 2.4s linear infinite;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  /* and the house's door glows a little while 2D is on */
  .views button[aria-pressed='true'] :global(svg) {
    filter: drop-shadow(0 0 3px color-mix(in srgb, var(--nib-on-brass) 40%, transparent));
  }
  @media (prefers-reduced-motion: reduce) {
    .views button[aria-pressed='true'] :global(.disc) {
      animation: none;
    }
    .views::before,
    .views button {
      transition: none;
    }
  }
</style>
