<!--
  Settings → Library: the library on the left (#15). Whether it is there and when it steps
  aside, then what it holds. Everything but the library itself shows only while it is on.
-->
<script lang="ts">
  import { setAutoCollapse, setFolders, setLibrary, setLibraryDynamic, setLikedSongs, settings } from '../lib/settings.svelte';
  import Switch from './Switch.svelte';
</script>

<section>
  <h4>On the left</h4>
  <Switch label="Library on the left" hint="Spotify’s library beside the 2D and 3D views: your playlists one click away." on={settings.library} onflip={setLibrary} />
  {#if settings.library}
    <Switch label="Dynamic" hint={settings.libraryDynamic ? 'Hidden until the pointer comes near the window’s left edge; then it slides out and pushes the page over.' : 'Always open.'} on={settings.libraryDynamic} onflip={setLibraryDynamic} />
    <Switch label="Collapse for Albums and Artists" hint={settings.autoCollapse ? 'Opening Albums or Artists folds the library away. Spotify’s Open Your Library brings it back.' : 'The library stays open when you open Albums or Artists.'} on={settings.autoCollapse} onflip={setAutoCollapse} />
  {/if}
</section>

{#if settings.library}
  <section>
    <h4>What it holds</h4>
    <Switch label="Liked Songs" hint="Its row at the top of the library." on={settings.likedSongs} onflip={setLikedSongs} />
    <Switch label="Folders" hint={settings.folders ? 'Folders open and close, as in Spotify.' : 'Every playlist in one list, by its own name.'} on={settings.folders} onflip={setFolders} />
  </section>
{/if}
