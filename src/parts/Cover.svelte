<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Cover.svelte).
  // An album cover, or (when Spotify has no picture) the title's first letter on a warm card.
  // `cors`: load it as the cover's colours are read (crossorigin="anonymous"), so both share one cached copy.
  // Otherwise the browser picks the smallest of Spotify's copies that's sharp at the size it's shown (`coverSizes`).
  // If the image host refuses that, it loads again the plain way: the cover always shows.
  import { untrack } from 'svelte'
  import { coverSizes, pictureOf } from '../lib/imageUrl'
  let { src: wanted, title, class: cls = '', cors = false }: { src: string | null | undefined; title: string; class?: string; cors?: boolean } = $props()
  // One that gives way to another (`cors`: the large ones, on a sleeve and a record) stays until that one is ready to be
  // drawn: with nothing in between, the sleeve flashed dark. Another size of the same cover is waited for however long.
  const WAIT_MS = 400
  let there = $state.raw(untrack(() => wanted))
  // (unpacked already as it takes over: drawn in that same frame)
  let unpacked = $state(false)
  const src = $derived(cors && wanted && there ? there : wanted)
  $effect(() => {
    const next = wanted
    const was = untrack(() => there)
    if (next === was) return
    if (!cors || !next || !was || typeof Image.prototype.decode !== 'function') {
      there = next
      return
    }
    let current = true
    const show = () => {
      if (!current) return
      unpacked = true
      there = next
    }
    const ahead = new Image()
    ahead.crossOrigin = 'anonymous'
    ahead.src = next
    ahead.decode().then(show, show)
    const long = pictureOf(next) === pictureOf(was) ? undefined : setTimeout(show, WAIT_MS)
    return () => {
      current = false
      clearTimeout(long)
    }
  })
  let refusedFor = $state<string | null>(null)
  let noSmall = $state<string | null>(null)
  const sizes = $derived(cors || noSmall === src ? null : coverSizes(src))
  const anonymous = $derived(cors && refusedFor !== src)
</script>

{#if src}
  <img class="cover {cls}" loading="lazy" decoding={unpacked ? 'sync' : 'async'} sizes={sizes ? 'auto, 300px' : undefined} srcset={sizes ?? undefined} {src} alt="" draggable="false" crossorigin={anonymous ? 'anonymous' : undefined}
    onerror={() => {
      if (sizes) noSmall = src ?? null
      else if (anonymous) refusedFor = src ?? null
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
