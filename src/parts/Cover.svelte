<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Cover.svelte), unchanged.
  // An album cover, or (when Spotify has no picture) the title's first letter on a warm card.
  // `cors`: load it as the cover's colours are read (crossorigin="anonymous"), so both share one cached copy.
  // If the image host refuses that, it loads again the plain way: the cover always shows.
  let { src, title, class: cls = '', cors = false }: { src: string | null | undefined; title: string; class?: string; cors?: boolean } = $props()
  let refusedFor = $state<string | null>(null)
  const anonymous = $derived(cors && refusedFor !== src)
</script>

{#if src}
  <img class="cover {cls}" {src} alt="" loading="lazy" draggable="false" crossorigin={anonymous ? 'anonymous' : undefined}
    onerror={() => {
      if (anonymous) refusedFor = src ?? null
    }}
  />
{:else}
  <span class="cover nocover {cls}" aria-hidden="true">{title.charAt(0)}</span>
{/if}

<style>
  .cover {
    display: block;
    object-fit: cover;
  }
  .nocover {
    display: grid;
  }
</style>
