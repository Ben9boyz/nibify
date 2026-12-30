<!--
  The small round pictures before an open album's artists (or a playlist's owner), as on Spotify's own page. Spotify gives
  them along with the album; where it didn't, an album's (`asks`) are asked for, their place kept till they're there.
-->
<script module lang="ts">
  const known = new Map<string, string | null>();
</script>

<script lang="ts">
  import type { Artist, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';

  let { spotify, artists, asks, onopen }: { spotify: SpotifyAdapter; artists: readonly Artist[]; asks: boolean; onopen: (e: MouseEvent, uri: string) => void } = $props();

  const MOST = 3;
  const isArtist = (a: Artist) => a.uri.startsWith('spotify:artist:');
  const shown = $derived(artists.filter((a) => a.imageUrl || (asks && isArtist(a))).slice(0, MOST));
  let found = $state.raw<Record<string, string | null>>({});
  const faceOf = (a: Artist) => a.imageUrl ?? found[a.uri] ?? known.get(a.uri) ?? null;
  $effect(() => {
    let gone = false;
    for (const a of shown) {
      if (a.imageUrl || known.has(a.uri)) continue;
      spotify.artist(a.uri).then(
        (i) => {
          known.set(a.uri, i?.imageUrl ?? null);
          if (!gone) found = { ...found, [a.uri]: i?.imageUrl ?? null };
        },
        () => {},
      );
    }
    return () => (gone = true);
  });
</script>

{#if shown.length}<span class="faces" aria-hidden="true">{#each shown as a, i (i)}{@const face = faceOf(a)}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the name beside it is the same link) --><span class="one" onclick={(e) => onopen(e, a.uri)}>{#if face || a.uri in found || known.has(a.uri)}<Cover src={face} title={a.name} />{/if}</span>{/each}</span>{/if}

<style>
  /* (no taller than the line it's in: the name stays where it was) */
  .faces {
    display: inline-flex;
    margin: -7px 9px -3px 0;
    vertical-align: middle;
  }
  .one {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    overflow: hidden;
    background: var(--nib-glass);
    cursor: pointer;
  }
  .one + .one {
    margin-left: -9px;
  }
  .one:nth-child(n + 2) {
    box-shadow: 0 0 0 2px var(--nib-panel);
  }
  .one :global(.cover) {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
