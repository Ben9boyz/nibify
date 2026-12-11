<!--
  The 2D/3D switch (#5): two words on a glass pill, a brass thumb sliding under the one that's on. The main view
  crossfades to the other view, which Home opens from now on. In the sidebar's header, or in Spotify's bottom bar.
-->
<script lang="ts">
  import { crossfade } from '../lib/crossfade';
  import { settings, setView } from '../lib/settings.svelte';
  import { VIEW_PATHS, type View } from '../home';
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  const show = (view: View) => {
    setView(view);
    if (spotify.location() !== VIEW_PATHS[view]) void crossfade(() => spotify.navigate(VIEW_PATHS[view]));
  };
  const VIEWS: [View, string, string][] = [
    ['2d', '2D', 'The compact view'],
    ['3d', '3D', 'The CD shelf'],
  ];
</script>

<div class="views" role="group" aria-label="View" data-on={settings.view}>
  {#each VIEWS as [v, label, about] (v)}
    <button type="button" aria-pressed={settings.view === v} onclick={() => show(v)} title={about}>{label}</button>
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
  @media (prefers-reduced-motion: reduce) {
    .views::before,
    .views button {
      transition: none;
    }
  }
</style>
