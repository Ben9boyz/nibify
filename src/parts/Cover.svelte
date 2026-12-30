<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Cover.svelte).
  // An album cover, or (when Spotify has no picture) the title's first letter on a warm card.
  // `cors`: load it as the cover's colours are read (crossorigin="anonymous"), so both share one cached copy.
  // Otherwise the browser picks the smallest of Spotify's copies that's sharp at the size it's shown (`coverSizes`).
  // `fades`: one that gives way to another cover fades off it (in a box it can lie over).
  // If the image host refuses that, it loads again the plain way: the cover always shows.
  import { untrack } from 'svelte'
  import { coverHttps, coverSizes, midCover, pictureOf } from '../lib/imageUrl'
  import { firstLetter } from '../lib/plainSleeve'
  let { src: given, title, class: cls = '', cors = false, fades = false }: { src: string | null | undefined; title: string; class?: string; cors?: boolean; fades?: boolean } = $props()
  // One that gives way to another (`cors`: the large ones, on a sleeve and a record) stays until that one is ready to be
  // drawn: with nothing in between, the sleeve flashed dark, and on a slow computer or line stood empty for as long as the
  // whole picture took. The 300-pixel copy, there first (the colours are read from it too), stands in until the whole one
  // is. Another size of the same cover is waited for however long; a new one that never comes, no longer than this.
  const WAIT_MS = 3000
  // (a cover of the 2D view may have Spotify's own form of it: refused where its colours are to be read, and another
  // address than the one that comes with the songs)
  const wanted = $derived(coverHttps(given))
  let there = $state.raw(untrack(() => wanted))
  // (unpacked already as it takes over: drawn in that same frame)
  let unpacked = $state(false)
  let refusedFor = $state<string | null>(null)
  let own = $state<HTMLImageElement>()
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
    const show = (url: string, plain = false) => {
      if (!current || whole) return
      whole = url === next
      unpacked = true
      if (plain) refusedFor = url
      if (fades && another && there === was && !document.hidden) leaving = was
      // (the one that's there, until this one is drawn: also where it has to be fetched a second time)
      else if (fades && own?.complete && own.naturalWidth) stand = { src: own.currentSrc, crossOrigin: own.crossOrigin }
      there = url
    }
    const unpack = (url: string, plain = false) => {
      const ahead = new Image()
      if (!plain) ahead.crossOrigin = 'anonymous'
      ahead.src = url
      return ahead.decode()
    }
    const another = pictureOf(next) !== pictureOf(was)
    const last = () => show(next)
    // (a host that won't have its colours read: fetched the plain way before it takes over, not after)
    unpack(next).then(last, () => unpack(next, true).then(() => show(next, true), last))
    const mid = another ? midCover(next) : null
    if (mid && mid !== next) unpack(mid).then(() => show(mid), () => {})
    const long = another ? setTimeout(() => there === was && last(), WAIT_MS) : undefined
    return () => {
      current = false
      clearTimeout(long)
    }
  })
  /** The same cover as the page has it already (the one in the grid that was pressed, in its own size): it stands here until this
   *  one has come. Loaded for its colours to be read, this one is fetched anew, and the sleeve lay empty for as long. */
  let stand = $state.raw(untrack(() => (cors && fades && wanted ? onPage(wanted) : null)))
  function onPage(url: string): { src: string; crossOrigin: string | null } | null {
    const mine = pictureOf(url)
    let best: HTMLImageElement | null = null
    for (const img of document.images) if (img.complete && img.naturalWidth > (best?.naturalWidth ?? 100) && pictureOf(img.currentSrc) === mine) best = img
    return best && { src: best.currentSrc, crossOrigin: best.crossOrigin }
  }
  const come = (e: Event) => {
    if (!stand) return
    const gone = () => (stand = null)
    void (e.currentTarget as HTMLImageElement).decode?.().then(gone, gone)
  }
  let noSmall = $state<string | null>(null)
  const sizes = $derived(cors || noSmall === src ? null : coverSizes(src))
  const anonymous = $derived(cors && refusedFor !== src)
  /** what a cover that doesn't come shows meanwhile (lib/pictures, which also asks for it again), and one with no picture */
  const letter = $derived(firstLetter(title))
</script>

{#if src}
  <img class="cover {cls}" loading={cors ? 'eager' : 'lazy'} decoding={unpacked ? 'sync' : 'async'} sizes={sizes ? 'auto, 300px' : undefined} srcset={sizes ?? undefined} {src} bind:this={own} alt="" data-letter={letter} draggable="false" crossorigin={anonymous ? 'anonymous' : undefined}
    onload={come}
    onerror={() => {
      if (sizes) noSmall = src ?? null
      else if (anonymous) refusedFor = src ?? null
      else if (stand && src && pictureOf(stand.src) !== pictureOf(src)) stand = null
    }}
  />
  {#if stand}<img class="cover stand {cls}" src={stand.src} alt="" aria-hidden="true" draggable="false" crossorigin={stand.crossOrigin === null ? undefined : 'anonymous'} decoding="sync" />{/if}
  {#if leaving}<img class="cover leaving {cls}" src={leaving} alt="" aria-hidden="true" draggable="false" crossorigin={anonymous ? 'anonymous' : undefined} decoding="sync" onanimationend={() => (leaving = null)} />{/if}
{:else}
  <span class="cover nocover {cls}" aria-hidden="true"><b>{letter}</b></span>
{/if}

<style>
  .cover {
    display: block;
    object-fit: cover;
  }
  .stand {
    position: absolute;
    inset: 0;
    pointer-events: none;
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
  /* a plain sleeve, as a record without a picture came in: warm card, a thin printed frame, and the letter in the middle.
     (`:where`: a place that has its own card for it says so) */
  :where(.nocover) {
    background: radial-gradient(120% 90% at 30% 12%, #6a5442, #46362a 48%, #2c211a);
    color: #ecdcc0;
    font-family: var(--nib-display, 'Fraunces'), serif;
    position: relative;
  }
  .nocover {
    display: grid;
    place-items: center;
    container-type: size;
    overflow: hidden;
  }
  .nocover b {
    font-weight: 500;
    font-size: 46cqmin;
    line-height: 1;
    opacity: 0.92;
  }
  .nocover::before {
    content: '';
    position: absolute;
    inset: 7%;
    border: max(1px, 0.5cqmin) solid currentColor;
    opacity: 0.26;
  }
</style>
