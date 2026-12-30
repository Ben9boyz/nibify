<!--
  Settings → Home: whose Home it is, nibify's covers or Spotify's own page (src/home.ts), and with nibify's, whether links to
  albums, playlists and artists lead into nibify everywhere or only on its covers (lib/links.ts).
-->
<script lang="ts">
  import { homeChanged } from '../home';
  import { setHome, setNibLinks, settings, type HomePage } from '../lib/settings.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Chips from './Chips.svelte';
  import Switch from './Switch.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  const HOMES = [
    ['nibify', 'Nibify’s'],
    ['spotify', 'Spotify’s'],
  ] as const;
  const pick = (home: HomePage) => {
    setHome(home);
    homeChanged(spotify);
  };
</script>

<section>
  <h4>Home page</h4>
  <Chips label="Home" options={HOMES} value={settings.home} onpick={pick} hint={settings.home === 'nibify' ? 'Your playlists and albums as covers.' : 'Spotify’s own Home, and its own pages. The button with four covers beside it opens nibify’s.'} />
  {#if settings.home === 'nibify'}
    <Switch label="Open everything in nibify" hint="Albums, playlists and artists you press anywhere, in search or the player too. Off: only on nibify’s Home." on={settings.nibLinks} onflip={setNibLinks} />
  {/if}
</section>
