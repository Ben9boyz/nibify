<script lang="ts">
  // The end page: the record has played to its end and nothing is queued. The record at rest, how it went, and
  // three records from your library to pick from. Nothing plays until you choose. (Intentional listening only.)
  import Cover from '../parts/Cover.svelte'
  import Records from './Records.svelte'
  import { ending } from '../lib/ending.svelte'
  import { endLine } from '../lib/ending'
  import { go } from '../lib/nav.svelte'

  const f = $derived(ending.finished)
</script>

{#if f}
  <section class="after" aria-labelledby="end-title">
    <div class="still" aria-hidden="true">
      {#if f.kind === 'CD'}
        <span class="cd"></span>
      {:else}
        <span class="rec vinyl"><Cover src={f.image} title={f.title} class="rec-label" /></span>
      {/if}
    </div>
    <h1 id="end-title">That was the whole {f.kind}.</h1>
    <p>{endLine(f)}</p>
    <p>Nothing plays next unless you choose it.</p>
    {#if f.picks.length}
      <div class="picks" role="group" aria-label="Pick another record">
        {#each f.picks as a (a.id)}
          <button onclick={() => go({ kind: 'album', id: a.id })} aria-label="{a.name} by {a.artist}">
            <Cover src={a.thumb ?? a.image} title={a.name} class="cv" />
            <span class="pk-t">{a.name}</span>
            <small>{a.artist}</small>
          </button>
        {/each}
      </div>
    {/if}
    <button class="btn" onclick={() => go({ kind: 'records' })}>Sit in the quiet</button>
  </section>
{:else}
  <!-- (nothing has ended this session: the page has nothing to say, so it's the records) -->
  <Records />
{/if}

<style>
  .after {
    max-width: 760px;
    padding-top: 10px;
  }
  .after h1 {
    font: 500 clamp(34px, 4.6vw, 58px) / 1.03 var(--serif);
    letter-spacing: -0.02em;
    margin: 18px 0 10px;
  }
  .after p {
    color: var(--muted, var(--ink-2));
    margin: 0 0 6px;
    font-size: 17px;
  }
  /* the record (or CD) at rest: no arm, not turning */
  .still {
    width: 132px;
    aspect-ratio: 240 / 220;
    display: grid;
    align-items: center;
  }
  .rec,
  .still .cd {
    position: relative;
    display: block;
    width: 84%;
    aspect-ratio: 1;
  }
  .rec :global(.rec-label) {
    position: absolute;
    inset: 33%;
    width: 34%;
    height: 34%;
    border-radius: 50%;
    font-size: 16px;
    box-shadow: 0 0 0 1.5px #ffffff12;
  }
  .picks {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    margin: 22px 0 24px;
    max-width: 520px;
  }
  .picks button {
    border: 0;
    background: none;
    padding: 0;
    text-align: left;
    font: 14px/1.3 var(--sans);
    color: var(--ink);
    cursor: pointer;
  }
  .picks :global(.cv) {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.7);
    font-size: 48px;
    transition: translate 0.2s;
  }
  .picks button:hover :global(.cv),
  .picks button:focus-visible :global(.cv) {
    translate: 0 -4px;
  }
  .pk-t {
    display: block;
    margin-top: 8px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .picks small {
    display: block;
    color: var(--muted, var(--ink-3));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .btn {
    border: 0;
    background: var(--glass2, #ffffff1f);
    color: var(--ink);
    padding: 11px 18px;
    border-radius: 999px;
    font: 600 15px var(--sans);
    display: inline-flex;
    gap: 8px;
    align-items: center;
    cursor: pointer;
  }
  .btn:hover {
    filter: brightness(1.1);
  }
</style>
