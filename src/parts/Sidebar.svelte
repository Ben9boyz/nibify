<!--
  The Nibify sidebar, in Spotify's right panel. Its player is nibify-old's column player (parts/Player.svelte, after
  niben.no's "Spilles nå"): the sleeve with the record peeking out of it (turning while it plays), the song (its name
  opens the album, the artist opens the artist), how far it has got, and the buttons. Ported with its look; what
  needed nibify-old's stores now goes through the Spotify adapter. The progress bar can be dragged to seek (#3).
  #4 gives it the rest of Spotify's bottom bar, laid out like nibify-old's turntable controls: shuffle and repeat
  around the transport, then ♥, ＋ (Add to queue or a playlist), the devices, lyrics and full screen, then the
  volume with mute; and the queue below.
  #5: the 2D/3D switch in the header.
  #6: the room's colour comes from lib/room.svelte.ts through the --nib-* tokens; ⚙ in the header tunes it.
  Still to come: the lock (#7), the record opening the full-screen player (#10).
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { crossfade } from '../lib/crossfade';
  import { createQueue } from '../lib/queue.svelte';
  import { settings, setView } from '../lib/settings.svelte';
  import { VIEW_PATHS, type View } from '../home';
  import { pageOf } from '../lib/uri';
  import type { Repeat, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Menu, { type MenuEntry } from './Menu.svelte';
  import Queue from './Queue.svelte';
  import Sleeve from './Sleeve.svelte';
  import TuneRoom from './TuneRoom.svelte';

  let { spotify, tickMs = 500 }: { spotify: SpotifyAdapter; tickMs?: number } = $props();

  // svelte-ignore state_referenced_locally (the adapter is fixed for the sidebar's life)
  const player = createPlayer(spotify, tickMs);
  // svelte-ignore state_referenced_locally
  const queue = createQueue(spotify, tickMs * 2);
  onDestroy(() => {
    player.stop();
    queue.stop();
  });

  const now = $derived(player.now);
  const track = $derived(now.track);
  const artist = $derived(track?.artists[0] ?? null);

  // While the bar is dragged it shows where it will land; Spotify seeks only when it's let go.
  let dragging = $state<number | null>(null);
  const at = $derived(dragging ?? Math.min(now.positionMs, track?.durationMs ?? 0));
  const progress = $derived(track?.durationMs ? at / track.durationMs : 0);

  const act = (fn: () => void) => () => {
    fn();
    player.refresh();
  };
  const open = (uri: string | undefined) => {
    const page = uri && pageOf(uri);
    if (page) spotify.navigate(page);
  };
  const valueOf = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);

  // what just happened, said for a moment under the buttons (and read out)
  let said = $state('');
  let saidTimer: ReturnType<typeof setTimeout> | undefined;
  const say = (text: string) => {
    said = text;
    clearTimeout(saidTimer);
    saidTimer = setTimeout(() => (said = ''), 2600);
  };
  const tried = (p: Promise<unknown>, ok: string) =>
    void p.then(
      () => {
        player.refresh();
        queue.refresh();
        say(ok);
      },
      () => say("Spotify didn't take that. Try again."),
    );

  const REPEAT_NEXT: Record<Repeat, Repeat> = { off: 'context', context: 'track', track: 'off' };
  const REPEAT_SAID: Record<Repeat, string> = { off: 'Repeat', context: 'Repeat all', track: 'Repeat one' };
  const volume = $derived(now.muted ? 0 : Math.round(now.volume * 100));

  // the 2D/3D switch (#5): the main view crossfades to the other view, which Home opens from now on
  const show = (view: View) => {
    setView(view);
    if (spotify.location() !== VIEW_PATHS[view]) void crossfade(() => spotify.navigate(VIEW_PATHS[view]));
  };
  const VIEWS: [View, string, string][] = [
    ['2d', '2D', 'The compact view'],
    ['3d', '3D', 'The CD shelf'],
  ];

  // ⚙ Tune the room (#6), over the sidebar; the focus goes back to ⚙ when it closes
  let tuning = $state(false);
  let tuneButton = $state<HTMLButtonElement>();
  const closeTune = () => {
    tuning = false;
    tuneButton?.focus();
  };

  // the open menu: ＋'s "Add to…" or the devices, under the button that opened it
  let menu = $state<{ title: string; entries: MenuEntry[]; anchor: HTMLElement; empty?: string } | null>(null);

  async function openAdd(e: MouseEvent): Promise<void> {
    const anchor = e.currentTarget as HTMLElement;
    const t = track;
    if (!t) return;
    if (menu?.anchor === anchor) return void (menu = null);
    const toQueue: MenuEntry = { label: 'Add to queue', icon: 'queue', run: () => tried(spotify.addToQueue([t.uri]), `${t.name} added to the queue`) };
    menu = { title: `Add ${t.name} to…`, entries: [toQueue], anchor };
    const lists = await spotify.playlists().catch(() => []);
    if (menu?.anchor !== anchor) return;
    menu = {
      ...menu,
      entries: [
        toQueue,
        ...lists.map((p, i): MenuEntry => ({ label: p.name, icon: 'crate', separated: i === 0, run: () => tried(spotify.addToPlaylist(p.uri, [t.uri]), `Added to ${p.name}`) })),
      ],
    };
  }

  async function openDevices(e: MouseEvent): Promise<void> {
    const anchor = e.currentTarget as HTMLElement;
    if (menu?.anchor === anchor) return void (menu = null);
    const list = await spotify.devices().catch(() => []);
    menu = {
      title: 'Play on',
      anchor,
      empty: 'No devices found. Open Spotify on another one.',
      entries: list.map((d) => ({ label: d.name, icon: d.type === 'computer' ? 'devices' : 'vol', checked: d.active, run: () => (d.active ? undefined : tried(spotify.transferTo(d.id), `Playing on ${d.name}`)) })),
    };
  }
</script>

<div class="room">
  <header class="head">
    <div class="views" role="group" aria-label="View" data-on={settings.view}>
      {#each VIEWS as [v, label, about] (v)}
        <button type="button" aria-pressed={settings.view === v} onclick={() => show(v)} title={about}>{label}</button>
      {/each}
    </div>
    <button class="ib bare" type="button" bind:this={tuneButton} onclick={() => (tuning = !tuning)} aria-label="Tune the room" aria-expanded={tuning} aria-controls="tune-room" title="Tune the room"><Icon name="tune" size={18} /></button>
  </header>
  <aside class="player" class:idle={!track} aria-label="Player">
    {#if track}
      <span class="pk-rec">
        <span class="pk-slv" aria-hidden="true">
          <Sleeve image={track.coverUrl} title={track.album.name} record spinning={!now.paused} label="{artist?.name ?? ''} ★ {track.album.name} ★" />
        </span>
      </span>
      <span class="pk-i">
        <h2 class="pk-t">
          <button class="name link" type="button" onclick={() => open(track.album.uri)} title="Open {track.album.name}">{track.name}</button>
        </h2>
        {#if artist}
          <button class="by link" type="button" onclick={() => open(artist.uri)}>{artist.name}</button>
        {/if}
      </span>
      <span class="pk-bar" style:--done="{progress * 100}%">
        <input
          type="range"
          aria-label="Seek"
          min="0"
          max={track.durationMs}
          step="1000"
          value={at}
          oninput={(e) => (dragging = valueOf(e))}
          onchange={(e) => {
            spotify.seek(valueOf(e));
            dragging = null;
            player.refresh();
          }}
        />
      </span>
      <span class="pk-time" aria-hidden="true"><span>{clock(at)}</span><span>{clock(track.durationMs)}</span></span>
      <span class="pk-ctl">
        <button class="cb sm" class:sel={now.shuffle} type="button" onclick={act(() => spotify.setShuffle(!now.shuffle))} aria-label="Shuffle" aria-pressed={now.shuffle} title="Shuffle"><Icon name="shuffle" size={16} /></button>
        <button class="cb" type="button" onclick={act(() => spotify.previous())} aria-label="Previous"><Icon name="prev" size={18} /></button>
        <button class="cb big" type="button" onclick={act(() => spotify.togglePlay())} aria-label={now.paused ? 'Play' : 'Pause'}>
          <Icon name={now.paused ? 'play' : 'pause'} size={18} />
        </button>
        <button class="cb" type="button" onclick={act(() => spotify.next())} aria-label="Next"><Icon name="next" size={18} /></button>
        <button class="cb sm" class:sel={now.repeat !== 'off'} data-one={now.repeat === 'track'} type="button" onclick={act(() => spotify.setRepeat(REPEAT_NEXT[now.repeat]))} aria-label={REPEAT_SAID[now.repeat]} title={REPEAT_SAID[now.repeat]}>
          <Icon name="repeat" size={16} />
        </button>
      </span>
      <span class="pk-more">
        <button class="ib" class:sel={now.liked} type="button" aria-pressed={now.liked} aria-label={now.liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'} title={now.liked ? 'Liked' : 'Like'}
          onclick={() => tried(spotify.setLiked(track.uri, !now.liked), now.liked ? 'Taken out of Liked Songs' : 'Added to Liked Songs')}>
          <Icon name={now.liked ? 'hearted' : 'heart'} size={16} />
        </button>
        <button class="ib" class:open={menu?.title.startsWith('Add')} type="button" onclick={openAdd} aria-label="Add {track.name} to…" aria-haspopup="menu" title="Add to queue or a playlist"><Icon name="plus" size={16} /></button>
        <button class="ib" class:open={menu?.title === 'Play on'} type="button" onclick={openDevices} aria-label="Devices" aria-haspopup="menu" title="Play on another device"><Icon name="devices" size={16} /></button>
        <button class="ib" type="button" onclick={() => spotify.openLyrics()} aria-label="Lyrics" title="Lyrics"><Icon name="lyrics" size={16} /></button>
        <button class="ib" type="button" onclick={() => spotify.openFullScreen()} aria-label="Full screen" title="Full screen"><Icon name="expand" size={16} /></button>
      </span>
      <span class="pk-vol" style:--done="{volume}%">
        <button class="ib bare" type="button" onclick={act(() => spotify.toggleMute())} aria-label={now.muted ? 'Unmute' : 'Mute'} aria-pressed={now.muted} title={now.muted ? 'Unmute' : 'Mute'}>
          <Icon name={now.muted || now.volume === 0 ? 'mute' : 'vol'} size={16} />
        </button>
        <input type="range" aria-label="Volume" min="0" max="100" step="1" value={volume} oninput={(e) => {
            if (now.muted) spotify.toggleMute();
            spotify.setVolume(valueOf(e) / 100);
            player.refresh();
          }} />
      </span>
      <p class="said" aria-live="polite">{said}</p>
    {:else}
      <span class="pk-none">
        <b>Nothing playing</b>
        <span class="status">Ready. Pick a record.</span>
      </span>
    {/if}
  </aside>
  <Queue {spotify} {queue} from={now.contextUri?.startsWith('spotify:album:') ? (track?.album.name ?? '') : ''} />
  {#if tuning}
    <TuneRoom onclose={closeTune} />
  {/if}
  {#if menu}
    <Menu title={menu.title} entries={menu.entries} anchor={menu.anchor} empty={menu.empty} onclose={() => (menu = null)} />
  {/if}
</div>

<style>
  /* The room behind the player: nibify-old's window ground, the record's room or the clock's (#6). */
  .room {
    box-sizing: border-box;
    height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    position: relative;
    padding: 10px 10px 10px 0;
    color: var(--nib-ink);
    /* the room's paint (nibify.css), lined up with the rest of the window */
    background: var(--nib-paint);
    background-attachment: fixed;
    font: 16px/1.5 'Manrope', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  /* the sidebar's header: ⚙ Tune the room on the right (#5's 2D/3D switch joins it) */
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0 6px 4px;
  }
  /* the 2D/3D switch: two words on a glass pill, a brass thumb sliding under the one that's on */
  .views {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 3px;
    border-radius: 999px;
    background: var(--nib-glass);
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .views::before {
    content: '';
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc(50% - 3px);
    border-radius: 999px;
    background: var(--nib-brass);
    transition: transform 300ms cubic-bezier(0.3, 0.9, 0.3, 1);
  }
  .views[data-on='3d']::before {
    transform: translateX(100%);
  }
  .head .views button {
    position: relative;
    min-width: 40px;
    padding: 4px 12px;
    border: 0;
    background: none;
    color: var(--nib-muted);
    font: 700 13px/1.2 'Manrope', sans-serif;
    letter-spacing: 0.04em;
    transition: color 300ms;
  }
  .head .views button:hover {
    color: var(--nib-ink);
  }
  .head .views button[aria-pressed='true'] {
    color: var(--nib-on-brass);
  }
  @media (prefers-reduced-motion: reduce) {
    .views::before,
    .views button {
      transition: none;
    }
  }
  .room :global(*) {
    box-sizing: border-box;
  }
  .room button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  /* nibify-old's parts/Player.svelte, in the column: the record on top, then the song, the time and the buttons,
     all centred */
  .player {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 18px 16px 14px;
    border-radius: 14px;
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
    text-align: center;
    min-width: 0;
  }
  .player.idle {
    padding: 22px 16px;
  }
  .pk-rec {
    position: relative;
    width: 216px;
    height: 144px;
    margin-bottom: 6px;
  }
  /* the sleeve with the record peeking out */
  .pk-slv {
    position: absolute;
    left: 0;
    top: 0;
    width: 144px;
    --out: 0.42;
  }
  .pk-rec:hover .pk-slv {
    --out: 0.5;
  }
  .pk-i {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
    max-width: 100%;
  }
  .pk-t {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    font: inherit;
  }
  .pk-i .name {
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 600 16px/1.25 'Manrope', sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .pk-i .by {
    padding: 0;
    border: 0;
    background: none;
    font: italic 400 15px 'Fraunces', serif;
    color: var(--nib-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .link:hover {
    text-decoration: underline;
  }

  /* the progress: nibify-old's thin bar, brass as far as the song has got; here it can be dragged, and a knob
     shows under the hand */
  .pk-bar {
    position: relative;
    width: 100%;
    margin-top: 6px;
  }
  .pk-bar input {
    display: block;
    width: 100%;
    height: 12px;
    margin: 0;
    background: transparent;
    appearance: none;
    cursor: pointer;
  }
  .pk-bar input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 12%, transparent) var(--done));
  }
  .pk-bar input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    margin-top: -4px;
    border-radius: 50%;
    background: var(--nib-brass);
    opacity: 0;
    transition: opacity 120ms;
  }
  .pk-bar input:hover::-webkit-slider-thumb,
  .pk-bar input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .pk-time {
    display: flex;
    justify-content: space-between;
    width: 100%;
    font: 12px 'Manrope', sans-serif;
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
  }
  .pk-ctl {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  /* nibify-old's round control buttons (app.css .cb); .big is play/pause, a dark knob in any room */
  .cb {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: none;
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    position: relative;
  }
  .cb:hover {
    background: var(--nib-glass);
  }
  .cb.big {
    /* fixed colour: the play knob, dark in any room */
    width: 46px;
    height: 46px;
    background: radial-gradient(circle at 50% 35%, #3a332e, #1d1916);
    color: #f3ece1;
    box-shadow:
      0 0 0 1px rgba(255, 240, 220, 0.1),
      0 8px 22px -6px rgba(0, 0, 0, 0.8),
      0 0 26px -6px color-mix(in srgb, var(--nib-amb) 60%, transparent);
  }

  .cb.sm {
    width: 34px;
    height: 34px;
    color: var(--nib-muted);
  }
  .cb.sm:hover {
    color: var(--nib-ink);
  }
  /* switched on (nibify-old's .cb.sel): brass, with a dot under it; repeat-one wears a small 1 */
  .cb.sel,
  .cb.sel:hover {
    color: var(--nib-brass);
  }
  .cb.sel::after {
    content: '';
    position: absolute;
    bottom: 1px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: var(--nib-brass);
  }
  .cb[data-one='true']::before {
    content: '1';
    position: absolute;
    top: 2px;
    right: 3px;
    font: 800 9px 'Manrope', sans-serif;
    color: var(--nib-brass);
  }

  /* the second row: nibify-old's glass icon buttons (app.css .ib, .ib.sm) */
  .pk-more {
    display: flex;
    gap: 8px;
    margin-top: 4px;
  }
  .ib {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    flex: none;
    transition: background 120ms, color 120ms;
  }
  .ib:hover,
  .ib.open {
    background: color-mix(in srgb, var(--nib-ink) 14%, transparent);
  }
  .ib.sel {
    color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
  }
  .ib.bare {
    background: none;
    color: var(--nib-muted);
  }
  .ib.bare:hover {
    color: var(--nib-ink);
  }

  /* the volume: the progress bar's brass line, a little shorter */
  .pk-vol {
    display: flex;
    align-items: center;
    gap: 4px;
    width: min(220px, 100%);
    margin-top: 2px;
  }
  .pk-vol input {
    flex: 1;
    min-width: 0;
    height: 12px;
    margin: 0;
    background: transparent;
    appearance: none;
    cursor: pointer;
  }
  .pk-vol input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 12%, transparent) var(--done));
  }
  .pk-vol input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    margin-top: -4px;
    border-radius: 50%;
    background: var(--nib-ink);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
  }
  .said {
    min-height: 18px;
    margin: 0;
    font: italic 400 13px 'Fraunces', serif;
    color: var(--nib-brass);
  }

  /* nothing playing (niben.no's empty "Spilles nå") */
  .pk-none {
    display: grid;
    gap: 4px;
  }
  .pk-none b {
    font: 500 22px 'Fraunces', serif;
  }
  .status {
    color: var(--nib-muted);
    font-size: 14px;
  }
</style>
