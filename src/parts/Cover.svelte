<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Cover.svelte).
  // An album cover, or (when Spotify has no picture) the title's first letter on a warm card.
  // `cors`: load it as the cover's colours are read (crossorigin="anonymous"), so both share one cached copy.
  // Otherwise the browser picks the smallest of Spotify's copies that's sharp at the size it's shown (`coverSizes`).
  // `fades`: one that gives way to another cover fades off it (in a box it can lie over).
  // If the image host refuses that, it loads again the plain way: the cover always shows.
  import { untrack } from 'svelte'
  import { coverSizes, midCover, pictureOf } from '../lib/imageUrl'
  let { src: wanted, title, class: cls = '', cors = false, fades = false }: { src: string | null | undefined; title: string; class?: string; cors?: boolean; fades?: boolean } = $props()
  // One that gives way to another (`cors`: the large ones, on a sleeve and a record) stays until that one is ready to be
  // drawn: with nothing in between, the sleeve flashed dark, and on a slow computer or line stood empty for as long as the
  // whole picture took. The 300-pixel copy, there first (the colours are read from it too), stands in until the whole one
  // is. Another size of the same cover is waited for however long; a new one that never comes, no longer than this.
  const WAIT_MS = 3000
  let there = $state.raw(untrack(() => wanted))
  // (unpacked already as it takes over: drawn in that same frame)
  let unpacked = $state(false)
  /** the one before, on its way off */
  let leaving = $state.raw<string | null>(null)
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
    let whole = false
    const show = (url: string) => {
      if (!current || whole) return
      whole = url === next
      unpacked = true
      if (fades && another && there === was && !document.hidden && !document.documentElement.classList.contains('nib-lite')) leaving = was
      there = url
    }
    const unpack = (url: string) => {
      const ahead = new Image()
      ahead.crossOrigin = 'anonymous'
      ahead.src = url
      return ahead.decode()
    }
    const another = pictureOf(next) !== pictureOf(was)
    const last = () => show(next)
    unpack(next).then(last, last)
    const mid = another ? midCover(next) : null
    if (mid && mid !== next) unpack(mid).then(() => show(mid), () => {})
    const long = another ? setTimeout(() => there === was && last(), WAIT_MS) : undefined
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
  <img class="cover {cls}" loading={cors ? 'eager' : 'lazy'} decoding={unpacked ? 'sync' : 'async'} sizes={sizes ? 'auto, 300px' : undefined} srcset={sizes ?? undefined} {src} alt="" draggable="false" crossorigin={anonymous ? 'anonymous' : undefined}
    onerror={() => {
      if (sizes) noSmall = src ?? null
      else if (anonymous) refusedFor = src ?? null
    }}
  />
  {#if leaving}<img class="cover leaving {cls}" src={leaving} alt="" aria-hidden="true" draggable="false" crossorigin={anonymous ? 'anonymous' : undefined} decoding="sync" onanimationend={() => (leaving = null)} />{/if}
{:else}
  <span class="cover nocover {cls}" aria-hidden="true">{title.charAt(0)}</span>
{/if}

<style>
  .cover {
    display: block;
    object-fit: cover;
  }
  .leaving {
    position: absolute;
    inset: 0;
    animation: leave 480ms cubic-bezier(0.3, 0, 0.4, 1) forwards;
    pointer-events: none;
  }
  @keyframes leave {
    to {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .leaving {
      animation-duration: 1ms;
    }
  }
  .nocover {
    display: grid;
  }
</style>
