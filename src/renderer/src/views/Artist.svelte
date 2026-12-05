<script lang="ts">
  // An artist, for now: their name and their records in your library. The full artist page (albums, singles,
  // Follow) comes with the Artists update.
  import Cover from '../parts/Cover.svelte'
  import { go } from '../lib/nav.svelte'
  import { library } from '../lib/library.svelte'
  import { firstArtist } from '../lib/format'

  let { id, name }: { id: string | null; name: string } = $props()

  const mine = $derived((library.albums ?? []).filter((a) => (id !== null && a.artistId === id) || a.artist === name || firstArtist(a.artist) === name))
</script>

<section>
  <p class="kind">Artist</p>
  <h1>{name}</h1>
  <h2>In your library</h2>
  {#if mine.length}
    <ul>
      {#each mine as a (a.id)}
        <li>
          <button onclick={() => go({ kind: 'album', id: a.id })} aria-label="{a.name}{a.year ? `, ${a.year}` : ''}">
            <Cover src={a.image ?? a.thumb} title={a.name} class="art" />
            <span class="name">{a.name}</span>
            <span class="year">{a.year}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="quiet">None of {name}'s records are saved yet.</p>
  {/if}
  <p class="quiet more">Their full page, with every album and single, arrives in a coming update.</p>
</section>

<style>
  .kind {
    margin: 24px 0 0;
    color: var(--muted);
    font-size: 14px;
  }
  h1 {
    margin: 4px 0 26px;
    font: 500 clamp(36px, 6cqi, 64px)/1 'Fraunces', serif;
    letter-spacing: -0.02em;
  }
  h2 {
    margin: 0 0 14px;
    font: italic 500 20px 'Fraunces', serif;
    color: var(--muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 20px;
  }
  button {
    width: 100%;
    display: grid;
    gap: 6px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  button :global(.art) {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 3px;
    font-size: 48px;
    box-shadow: 0 14px 30px -16px #000;
  }
  .name {
    font-weight: 600;
  }
  .year {
    font-size: 13px;
    color: var(--muted);
  }
  .quiet {
    color: var(--muted);
  }
  .more {
    margin-top: 28px;
  }
</style>
