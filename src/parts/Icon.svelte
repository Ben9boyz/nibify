<script lang="ts" module>
  export type { IconName } from '../lib/icons'
</script>

<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Icon.svelte), unchanged.
  // One icon from the set in lib/icons.ts.
  import { iconParts, type IconName } from '../lib/icons'

  let { name, size = 18 }: { name: IconName; size?: number } = $props()
  const p = $derived(iconParts(name))
</script>

<svg width={size} height={size} aria-hidden="true" {...p.attrs}>
  {#each p.shapes as s, i (i)}
    <svelte:element this={s.tag} xmlns="http://www.w3.org/2000/svg" {...s.attrs} />
  {/each}
</svg>
