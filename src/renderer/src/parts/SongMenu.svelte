<script lang="ts">
  // The song menu: Play next, Add to queue, Go to artist, Go to album, Save / Remove album, Copy link (and what
  // the place it was opened from adds). A real menu: arrow keys move, Home/End jump, Esc or Tab closes, and
  // focus goes back to where it came from. It always stays inside the window.
  import { tick } from 'svelte'
  import { closeMenu, menu, type MenuSong } from '../lib/menu.svelte'
  import { go } from '../lib/nav.svelte'
  import { albumByUri, setAlbumSaved } from '../lib/library.svelte'
  import { addToQueue, playNext } from '../lib/queue.svelte'
  import { say } from '../lib/toast.svelte'
  import type { QueueItem } from '@shared/types'

  let box = $state<HTMLElement>()
  let left = $state(0)
  let top = $state(0)

  const item = (s: MenuSong): QueueItem => ({ uri: s.uri, name: s.name, artist: s.artist, ms: s.ms, image: s.image, albumUri: s.albumUri })
  const album = $derived(menu.song?.albumUri ? albumByUri(menu.song.albumUri) : undefined)

  interface Entry {
    label: string
    run: () => void | Promise<void>
    gap?: boolean
  }

  const entries = $derived.by((): Entry[] => {
    const s = menu.song
    if (!s) return []
    const list: Entry[] = [
      { label: 'Play next', run: () => (playNext([item(s)]), say(`${s.name} will play next`)) },
      { label: 'Add to queue', run: () => (addToQueue([item(s)]), say(`${s.name} added to the queue`)) },
      ...menu.extras.map((x) => ({ label: x.label, run: x.run })),
      { label: 'Go to artist', gap: true, run: () => go({ kind: 'artist', id: s.artistId, name: s.artist.split(', ')[0] ?? s.artist }) },
    ]
    // (the actions run after the menu has closed and the library may have changed: take what they need now)
    const a = album
    if (a) list.push({ label: 'Go to album', run: () => go({ kind: 'album', id: a.id }) })
    if (s.albumUri) {
      const albumUri = s.albumUri
      list.push(
        a
          ? { label: 'Remove album from library', gap: true, run: async () => say((await setAlbumSaved(albumUri, false)) ?? `${a.name} removed from your library`) }
          : { label: 'Save album to library', gap: true, run: async () => say((await setAlbumSaved(albumUri, true)) ?? 'Album saved to your library') },
      )
    }
    list.push({
      label: 'Copy link',
      gap: !s.albumUri,
      run: async () => {
        const r = await window.nibify.copyText(`https://open.spotify.com/track/${s.uri.split(':')[2]}`)
        say(r.ok ? 'Link copied' : r.error)
      },
    })
    return list
  })

  // place it where it was asked for, but inside the window; then put focus on the first entry
  $effect(() => {
    if (!menu.open || !box) return
    const { width, height } = box.getBoundingClientRect()
    left = Math.max(8, Math.min(menu.x, innerWidth - width - 8))
    top = Math.max(8, Math.min(menu.y, innerHeight - height - 8))
    void tick().then(() => box?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
  })

  function choose(e: Entry): void {
    closeMenu()
    void e.run()
  }

  function onkeydown(e: KeyboardEvent): void {
    const items = [...(box?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = (i: number): void => {
      e.preventDefault()
      items[(i + items.length) % items.length]?.focus()
    }
    if (e.key === 'ArrowDown') to(at + 1)
    else if (e.key === 'ArrowUp') to(at - 1)
    else if (e.key === 'Home') to(0)
    else if (e.key === 'End') to(items.length - 1)
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      closeMenu()
    }
  }

  // a click anywhere else, scrolling or resizing closes it
  function onpointerdown(e: PointerEvent): void {
    if (menu.open && box && !box.contains(e.target as Node)) closeMenu()
  }
</script>

<svelte:window {onpointerdown} onresize={closeMenu} onblur={closeMenu} />
<svelte:document onscroll={closeMenu} />

{#if menu.open && menu.song}
  <div class="menu" role="menu" aria-label="{menu.song.name}: options" bind:this={box} style:left="{left}px" style:top="{top}px" tabindex="-1" {onkeydown}>
    {#each entries as e (e.label)}
      {#if e.gap}<div class="gap" role="separator"></div>{/if}
      <button role="menuitem" tabindex="-1" onclick={() => choose(e)}>{e.label}</button>
    {/each}
  </div>
{/if}

<style>
  .menu {
    position: fixed;
    z-index: 50;
    min-width: 220px;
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
  .gap {
    height: 1px;
    margin: 4px 6px;
    background: #ffffff12;
  }
</style>
