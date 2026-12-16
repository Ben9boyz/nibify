<!--
  Settings → Library: the library on the left (#15). Behaviour: what opening Albums or Artists does to it. Layout:
  whether it is there, and what it holds. Everything but the library itself shows only while it is on.
-->
<script lang="ts">
  import { setAutoCollapse, setFolders, setLibrary, setLibraryDynamic, setLikedSongs, settings } from '../lib/settings.svelte';
  import Switch from './Switch.svelte';
</script>

{#if settings.library}
  <section>
    <h4>Behaviour</h4>
    <Switch label="Collapse for Albums and Artists" hint={settings.autoCollapse ? 'Opening Albums or Artists folds the library away. Spotify’s Open Your Library brings it back.' : 'The library stays open when you open Albums or Artists.'} on={settings.autoCollapse} onflip={setAutoCollapse} />
  </section>
{/if}

<section>
  <h4>Layout</h4>
  <Switch label="Library on the left" hint="Spotify’s library beside the 2D and 3D views: your playlists one click away." on={settings.library} onflip={setLibrary} />
  {#if settings.library}
    <div class="dynamic">
      <button type="button" class="pill" aria-pressed={settings.libraryDynamic} onclick={() => setLibraryDynamic(!settings.libraryDynamic)}>Dynamic</button>
      <small>{settings.libraryDynamic ? 'Hidden until the pointer comes near the window’s left edge; then it slides out and pushes the page over.' : 'Always open.'}</small>
    </div>
    <Switch label="Liked Songs" hint="Its row at the top of the library." on={settings.likedSongs} onflip={setLikedSongs} />
    <Switch label="Folders" hint={settings.folders ? 'Folders open and close, as in Spotify.' : 'Every playlist in one list, by its own name.'} on={settings.folders} onflip={setFolders} />
  {/if}
</section>

<style>
  .dynamic {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: -6px;
  }
  /* a pill, as Fill the view's in 2D */
  .pill {
    flex: none;
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 12px;
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .pill[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  small {
    color: var(--nib-muted);
    font-size: 12.5px;
    line-height: 1.35;
  }
</style>
