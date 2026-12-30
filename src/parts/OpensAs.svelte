<!--
  How an album opens and how a playlist does, one under the other: the same for both while the link between them is on, as
  "per row" is. In Settings (Home) and in the setup, beside a preview of it. And under them what goes with nibify's own two ways.
-->
<script lang="ts">
  import { ALBUM_OPENS, ALBUM_OPENS_SAID, setAlbumOpens, setOpensLinked, setRecordPeeks, setSleeveFlies, settings, type AlbumOpens } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Switch from './Switch.svelte';
  import Tie from './Tie.svelte';

  const ways = $derived([settings.albumOpens, settings.listOpens]);
</script>

<Tie on={settings.opensLinked} onflip={setOpensLinked}>
  <Chips label="An album opens" options={ALBUM_OPENS} value={settings.albumOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v)} hint={ALBUM_OPENS_SAID[settings.albumOpens]} />
  <Chips label="A playlist opens" options={ALBUM_OPENS} value={settings.listOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v, 'playlists')} hint={ways[0] === ways[1] ? '' : ALBUM_OPENS_SAID[settings.listOpens]} />
</Tie>
{#if ways.includes('sleeve')}
  <Switch label="Sleeve flies out" hint="Off, it opens and closes in place." on={settings.sleeveFlies} onflip={() => setSleeveFlies(!settings.sleeveFlies)} />
{/if}
{#if ways.some((w) => w !== 'pull')}
  <Switch label="Record peeking out" on={settings.recordPeeks} onflip={() => setRecordPeeks(!settings.recordPeeks)} />
{/if}
