<!-- The top of the 2D view's own page for an artist's discography (twod/artistTop.ts puts it there). -->
<script lang="ts">
  import { readDiscography } from '../lib/discography';
  import { patiently } from '../lib/patient';
  import { pageOf } from '../lib/uri';
  import type { Discography, SpotifyAdapter } from '../spotify/adapter';
  import ArtistTop from './ArtistTop.svelte';

  let { spotify, uri, cardOf }: { spotify: SpotifyAdapter; uri: string; /** the page's own cover of a record, where it shows one */ cardOf: (uri: string) => HTMLElement | null } = $props();

  let shelf = $state.raw<Discography | null>(null);
  let failed = $state(false);
  $effect(() => {
    const wanted = uri;
    const reading = patiently((fresh) => readDiscography(spotify, wanted, fresh), { got: (d) => ((shelf = d), (failed = false)), failed: () => (failed = true) });
    return reading.stop;
  });
  const go = (to: string) => {
    const page = pageOf(to);
    if (page) spotify.navigate(page);
  };
  const open = (record: string) => {
    const card = cardOf(record);
    if (card) card.click();
    else go(record);
  };
</script>

<div class="room"><ArtistTop {spotify} {uri} {shelf} called={shelf?.name ?? ''} {failed} tall came onrecord={open} onpage={() => go(uri)} /></div>

<style>
  .room {
    container: nib-artist / inline-size;
    /* (a little into the page's own sides, so the names stand over the covers' edge) */
    --side: clamp(12px, 1.4vw, 24px);
    --corner: 18px 18px 0 0;
    margin: 0 calc(-1 * var(--side));
    padding: 0 var(--side);
  }
</style>
