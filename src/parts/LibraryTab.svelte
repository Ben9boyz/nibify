<!--
  Settings → Library: the library on the left (#15). Behaviour: what opening Albums or Artists does to it. Layout:
  whether it is there, and what it holds. Everything but the library itself shows only while it is on.
-->
<script lang="ts">
  import { setAutoCollapse, setFolders, setLibrary, setLikedSongs, settings } from '../lib/settings.svelte';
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
    <Switch label="Liked Songs" hint="Its row at the top of the library." on={settings.likedSongs} onflip={setLikedSongs} />
    <Switch label="Folders" hint={settings.folders ? 'Folders open and close, as in Spotify.' : 'Every playlist in one list, by its own name.'} on={settings.folders} onflip={setFolders} />
  {/if}
</section>
