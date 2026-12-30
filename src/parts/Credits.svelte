<!--
  Credits, as Spotify's Now playing panel has it: who's on the song, the first the main artist, the rest featured;
  each opens their page.
-->
<script lang="ts">
  import type { Artist } from '../spotify/adapter';

  let { artists, onopen }: { artists: Artist[]; onopen: (uri: string, from?: Element) => void } = $props();
</script>

{#if artists.length}
  <section class="card" aria-label="Credits">
    <h3>Credits</h3>
    <ul>
      {#each artists as a, i (a.uri || a.name)}
        <li>
          <button class="who link" type="button" onclick={(e) => a.uri && onopen(a.uri, e.currentTarget)}>{a.name}</button>
          <small>{i === 0 ? 'Main artist' : 'Featured'}</small>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .card {
    padding: 14px 16px 12px;
    border-radius: var(--sk-row-r, 14px);
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
  }
  h3 {
    margin: 0 0 8px;
    font: var(--sk-weight, 500) 17px var(--nib-display, 'Fraunces'), serif;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 8px;
  }
  li {
    display: grid;
  }
  .who {
    justify-self: start;
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 600 14px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  small {
    color: var(--nib-muted);
    font-size: 12px;
  }
</style>
