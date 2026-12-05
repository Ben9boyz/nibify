<script lang="ts">
  // The app once you're logged in: top bar, sidebar (or nav chips when the window is narrow), the view, and
  // the little player in the corner.
  import type { Account } from '@shared/types'
  import { onDestroy } from 'svelte'
  import TopBar from './parts/TopBar.svelte'
  import Sidebar from './parts/Sidebar.svelte'
  import NavChips from './parts/NavChips.svelte'
  import Peek from './parts/Peek.svelte'
  import Records from './views/Records.svelte'
  import AlbumView from './views/Album.svelte'
  import Soon from './views/Soon.svelte'
  import Listening from './views/Listening.svelte'
  import QueueDrawer from './parts/QueueDrawer.svelte'
  import SongMenu from './parts/SongMenu.svelte'
  import Toast from './parts/Toast.svelte'
  import ArtistView from './views/Artist.svelte'
  import MixesView from './views/Mixes.svelte'
  import MixView from './views/Mix.svelte'
  import End from './views/End.svelte'
  import { startEnding } from './lib/ending.svelte'
  import { loadRoom } from './lib/room.svelte'
  import SearchView from './views/Search.svelte'
  import { focusSearch, resetSearch, startSearch } from './lib/search.svelte'
  import { resetQueue, startQueue } from './lib/queue.svelte'
  import { back, forward, nav, resetNav } from './lib/nav.svelte'
  import { forgetLibrary, loadLibrary } from './lib/library.svelte'
  import { startPlayer, stopPlayer, togglePlay } from './lib/player.svelte'

  let { account, onlogout }: { account: Account; onlogout: () => void } = $props()

  let main = $state<HTMLElement>()
  /** the listening view takes the whole window: no sidebar, no chips, no corner card */
  const listening = $derived(nav.view.kind === 'now')

  // how this account listens (Free / Intentional)
  $effect.pre(() => loadRoom(account.username))
  void loadLibrary()
  $effect.pre(() => startSearch(account.username))
  void startPlayer()
  const stopQueue = startQueue()
  const stopEnding = startEnding()
  onDestroy(() => {
    stopQueue()
    stopEnding()
    stopPlayer()
  })

  async function logout(): Promise<void> {
    stopPlayer()
    forgetLibrary()
    resetSearch()
    resetNav()
    resetQueue()
    loadRoom(null)
    await window.nibify.logout()
    onlogout()
  }

  // a new view starts at the top
  $effect(() => {
    void nav.view
    main?.scrollTo({ top: 0 })
  })

  const isMac = navigator.platform.toLowerCase().includes('mac')
  const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

  function onkeydown(e: KeyboardEvent): void {
    const mod = e.metaKey || e.ctrlKey
    // Cmd K (Mac) / Ctrl K: search, from anywhere (also from another box; on a Mac Ctrl K there still deletes to the
    // end of the line)
    if ((isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      focusSearch()
      return
    }
    if (typing(e.target)) return
    if ((e.altKey && e.key === 'ArrowLeft') || (mod && e.key === '[')) {
      e.preventDefault()
      back()
    } else if ((e.altKey && e.key === 'ArrowRight') || (mod && e.key === ']')) {
      e.preventDefault()
      forward()
    } else if (e.key === ' ' && !(e.target instanceof Element && e.target.closest('button, [role="option"]'))) {
      e.preventDefault()
      togglePlay()
    }
  }

  // the mouse's own back / forward buttons
  function onmouseup(e: MouseEvent): void {
    if (e.button === 3) back()
    else if (e.button === 4) forward()
  }
</script>

<svelte:window {onkeydown} {onmouseup} />

<div class="shell" class:listening>
  <TopBar />
  {#if listening}
    <main bind:this={main}><Listening /></main>
  {:else}
    <Sidebar {account} onlogout={logout} />
    <main bind:this={main}>
      <NavChips onlogout={logout} />
      {#if nav.view.kind === 'album'}
        {#key nav.view.id}<AlbumView id={nav.view.id} />{/key}
      {:else if nav.view.kind === 'artist'}
        {#key `${nav.view.id}|${nav.view.name}`}<ArtistView id={nav.view.id} name={nav.view.name} />{/key}
      {:else if nav.view.kind === 'mix'}
        {#key nav.view.id}<MixView id={nav.view.id} />{/key}
      {:else if nav.view.kind === 'end'}
        <End />
      {:else if nav.view.kind === 'search'}
        <SearchView />
      {:else if nav.view.kind === 'mixes'}
        <MixesView />
      {:else if nav.view.kind === 'artists'}
        <Soon title="Artists" line="The artists you follow arrive in a coming update." />
      {:else}
        <Records />
      {/if}
    </main>
    <Peek />
  {/if}
  <QueueDrawer />
  <SongMenu />
  <Toast />
</div>

<style>
  .shell {
    height: 100%;
    display: grid;
    grid-template-columns: 248px minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas:
      'top top'
      'side main';
  }
  main {
    grid-area: main;
    overflow: auto;
    padding: 8px 28px 140px;
    container-type: inline-size;
  }
  /* listening: the turntable takes the whole window */
  .shell.listening {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'top'
      'main';
  }
  .shell.listening main {
    padding-bottom: 28px;
  }
  @media (max-width: 720px) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas:
        'top'
        'main';
    }
    main {
      padding: 0 16px 120px;
    }
  }
</style>
