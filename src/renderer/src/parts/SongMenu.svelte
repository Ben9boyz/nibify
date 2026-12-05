<script lang="ts">
  // The song menu: Play next, Add to queue, Go to artist, Go to album, Save / Remove album, Copy link (and what
  // the place it was opened from adds). A real menu: arrow keys move, Home/End jump, Esc or Tab closes, and
  // focus goes back to where it came from. It always stays inside the window.
  import { tick } from 'svelte'
  import { closeMenu, menu } from '../lib/menu.svelte'
  import { go } from '../lib/nav.svelte'
  import { firstArtist } from '../lib/format'
  import { addToMix, albumByUri, setAlbumSaved, yourMixes } from '../lib/library.svelte'
  import { newMix } from '../lib/mixes.svelte'
  import { addToQueue, playNext } from '../lib/queue.svelte'
  import { say } from '../lib/toast.svelte'

  let box = $state<HTMLElement>()
  /** the second panel: "Add to mix ▸" shows your mixes in place of the menu */
  let panel = $derived<'main' | 'mixes'>(menu.open ? menu.startIn : 'main')
  let left = $state(0)
  let top = $state(0)

  const album = $derived(menu.song?.albumUri ? albumByUri(menu.song.albumUri) : undefined)

  interface Entry {
    label: string
    run: () => void | Promise<void>
    /** a separator line goes before this entry */
    separated?: boolean
    /** choosing it keeps the menu open (it opens the second panel) */
    stay?: boolean
    /** it's "Add to mix ▸" (→ also opens the mixes) */
    opensMixes?: boolean
  }

  // one song or several picked together: what the entries say and act on
  const many = $derived(menu.songs.length > 1)
  const what = $derived(many ? `${menu.songs.length} songs` : (menu.song?.name ?? ''))

  /** add the songs (in order) to a mix; says how it went */
  async function putOn(mixUri: string, mixName: string): Promise<void> {
    const songs = [...menu.songs]
    for (const x of songs) {
      const error = await addToMix(mixUri, x.uri)
      if (error) return say(error)
    }
    say(`${songs.length > 1 ? `${songs.length} songs` : songs[0]?.name} added to ${mixName}`)
  }

  // the second panel: your mixes (and a new one), and the way back
  const mixEntries = $derived.by((): Entry[] => {
    if (!menu.song) return []
    return [
      { label: '← Back', stay: true, run: () => openPanel('main') },
      {
        label: 'New mix',
        separated: true,
        run: async () => {
          const songs = [...menu.songs]
          const m = await newMix()
          if (!m) return
          for (const x of songs) {
            const error = await addToMix(m.uri, x.uri)
            if (error) return say(error)
          }
          say(`${songs.length > 1 ? `${songs.length} songs are` : `${songs[0]?.name} is`} on ${m.name}`)
        },
      },
      ...yourMixes().map((m, i) => ({
        label: m.name,
        separated: i === 0,
        run: () => putOn(m.uri, m.name),
      })),
    ]
  })

  async function openPanel(which: 'main' | 'mixes'): Promise<void> {
    panel = which
    await tick()
    box?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }

  const entries = $derived.by((): Entry[] => {
    const s = menu.song
    if (!s) return []
    const songs = [...menu.songs]
    const said = what
    const together: Entry[] = [
      { label: 'Play next', run: () => (playNext(songs), say(`${said} will play next`)) },
      { label: 'Add to queue', run: () => (addToQueue(songs), say(`${said} added to the queue`)) },
      { label: 'Add to mix ▸', stay: true, opensMixes: true, run: () => openPanel('mixes') },
      ...menu.extras.map((x) => ({ label: x.label, run: x.run })),
    ]
    // (going somewhere, saving its album, copying its link: for one song only)
    if (many) return together
    const list: Entry[] = [
      ...together,
      // (Spotify joins several artists with ", ": the first is the one to go to)
      { label: 'Go to artist', separated: true, run: () => go({ kind: 'artist', id: s.artistId, name: firstArtist(s.artist) }) },
    ]
    // (the actions run after the menu has closed and the library may have changed: take what they need now)
    const a = album
    if (a) list.push({ label: 'Go to album', run: () => go({ kind: 'album', id: a.id }) })
    if (s.albumUri) {
      const albumUri = s.albumUri
      list.push(
        a
          ? { label: 'Remove album from library', separated: true, run: async () => say((await setAlbumSaved(albumUri, false)) ?? `${a.name} removed from your library`) }
          : { label: 'Save album to library', separated: true, run: async () => say((await setAlbumSaved(albumUri, true)) ?? 'Album saved to your library') },
      )
    }
    list.push({
      label: 'Copy link',
      separated: !s.albumUri,
      run: async () => {
        const r = await window.nibify.copyText(`https://open.spotify.com/track/${s.uri.split(':')[2]}`)
        say(r.ok ? 'Link copied' : r.error)
      },
    })
    return list
  })

  // place it where it was asked for, but inside the window; then put focus on the first entry
  $effect(() => {
    void panel // (the mixes panel can be taller: place it again)
    if (!menu.open || !box) return
    const { width, height } = box.getBoundingClientRect()
    left = Math.max(8, Math.min(menu.x, innerWidth - width - 8))
    top = Math.max(8, Math.min(menu.y, innerHeight - height - 8))
    void tick().then(() => box?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
  })

  function choose(e: Entry): void {
    if (!e.stay) closeMenu()
    void e.run()
  }

  function onkeydown(e: KeyboardEvent): void {
    const items = [...(box?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = (i: number): void => {
      e.preventDefault()
      items[(i + items.length) % items.length]?.focus()
    }
    const focused = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowRight' && panel === 'main' && entries[focused]?.opensMixes) {
      e.preventDefault()
      void openPanel('mixes')
    } else if (e.key === 'ArrowLeft' && panel === 'mixes') {
      e.preventDefault()
      void openPanel('main')
    } else if (e.key === 'ArrowDown') to(at + 1)
    else if (e.key === 'ArrowUp') to(at - 1)
    else if (e.key === 'Home') to(0)
    else if (e.key === 'End') to(items.length - 1)
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault() // (so the queue drawer behind it doesn't take the Esc too)
      e.stopPropagation()
      closeMenu()
    }
  }

  // scrolling anything yourself (the album page, the queue) closes it. Wheel and touch, not 'scroll': the browser
  // scrolls a right-clicked row into view as it takes focus, and that must not close the menu it just opened.
  $effect(() => {
    if (!menu.open) return
    const opts = { capture: true, passive: true }
    addEventListener('wheel', closeMenu, opts)
    addEventListener('touchmove', closeMenu, opts)
    return () => {
      removeEventListener('wheel', closeMenu, opts)
      removeEventListener('touchmove', closeMenu, opts)
    }
  })

  // a click anywhere else, or resizing, closes it
  function onpointerdown(e: PointerEvent): void {
    if (menu.open && box && !box.contains(e.target as Node)) closeMenu()
  }
</script>

<svelte:window {onpointerdown} onresize={closeMenu} onblur={closeMenu} />

{#if menu.open && menu.song}
  <div class="menu" role="menu" aria-label="{what}: options" bind:this={box} style:left="{left}px" style:top="{top}px" tabindex="-1" {onkeydown}>
    {#each panel === 'mixes' ? mixEntries : entries as e, i (`${panel}-${i}`)}
      {#if e.separated}<div class="separator" role="separator"></div>{/if}
      <button role="menuitem" tabindex="-1" onclick={() => choose(e)}>{e.label}</button>
    {/each}
  </div>
{/if}

<style>
  .menu {
    position: fixed;
    z-index: 50;
    min-width: 220px;
    max-height: min(420px, calc(100vh - 16px));
    overflow: auto;
    padding: 5px;
    border-radius: 8px;
    background: #2c231c;
    border: 1px solid #ffffff14;
    box-shadow: 0 20px 40px -12px #000;
    outline: none;
  }
  button {
    display: block;
    width: 100%;
    padding: 9px 12px;
    border: 0;
    border-radius: 5px;
    background: none;
    text-align: left;
    font-size: 14px;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: #ffffff14;
    outline: none;
  }
  .separator {
    height: 1px;
    margin: 4px 6px;
    background: #ffffff12;
  }
</style>
