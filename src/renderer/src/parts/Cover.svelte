<script lang="ts">
  // An album cover, or (when Spotify has no picture) the title's first letter on a warm card.
  let { src, title, class: cls = '' }: { src: string | null | undefined; title: string; class?: string } = $props()
</script>

{#if src}
  <img class="cover {cls}" {src} alt="" loading="lazy" draggable="false" />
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
