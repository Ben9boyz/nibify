<!--
  Settings → Home: Spotify's library on the left (#15), beside both views: whether it's there, when it steps aside, and its
  folders. Everything but the library itself shows only while it is on. With Spotify's Home it's Spotify's own (library.svelte.ts),
  which none of this is about.
-->
<script lang="ts">
  import { setFolders, setLibrary, setLibraryDynamic, settings } from '../lib/settings.svelte';
  import Switch from './Switch.svelte';
</script>

{#if settings.home === 'nibify'}
<section>
  <h4>Library on the left</h4>
  <Switch label="Show it" on={settings.library} onflip={setLibrary} />
  {#if settings.library}
    <Switch label="Slide out of the way" hint="Hidden until the pointer comes near the left edge." on={settings.libraryDynamic} onflip={setLibraryDynamic} />
    <Switch label="Folders" on={settings.folders} onflip={setFolders} />
  {/if}
</section>
{/if}
