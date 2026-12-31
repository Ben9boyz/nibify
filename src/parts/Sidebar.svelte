<!--
  The Nibify sidebar, in Spotify's right panel. Its player is nibify-old's column player (parts/Player.svelte, after
  niben.no's "Spilles nå"): the sleeve with the record peeking out of it (turning while it plays), the song (its name
  opens the album, the artist opens the artist), how far it has got, and the buttons. Ported with its look; what
  needed nibify-old's stores now goes through the Spotify adapter. The progress bar can be dragged to seek (#3).
  #4 gives it the rest of Spotify's bottom bar, laid out like nibify-old's turntable controls: shuffle and repeat
  around the transport, then ♥, ＋ (Add to queue or a playlist), the devices, lyrics and full screen, then the
  volume with mute; and the queue below.
  Under it: Next in queue (just the next song; Open queue for the whole queue), then About the artist and Credits,
  as Spotify's Now playing panel has them.
  #6: the room's colour comes from lib/room.svelte.ts through the --nib-* tokens; the one ⚙ in Spotify's top bar tunes it (Settings).
  #10: the record, ⤢ and the lyrics button open the full-screen player (lib/fullscreen.ts), the words in it.
  Still to come: the lock (#7).
-->
<script lang="ts">
  import { every } from '../lib/beat';
  import { onDestroy } from 'svelte';
  import { clock, short } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { createQueue } from '../lib/queue.svelte';
  import { flyTo } from '../lib/fly';
  import { openFullScreen } from '../lib/fullscreen';
  import { queueUp } from '../lib/queueUp';
  import { offerUndo } from '../lib/undo';
  import { pageOf } from '../lib/uri';
  import { settings } from '../lib/settings.svelte';
  import { chipText, heldText, isOn, MINUTES } from '../lib/lock';
  import { lockMenu, lockReport, lockableNow, locks, lockNow, lockedStep, notNow, setMode } from '../lib/lock.svelte';
  import type { Device, Repeat, SpotifyAdapter } from '../spotify/adapter';
  import SleepButton from './SleepButton.svelte';
  import { pressRepeat, pressShuffle, REPEAT_SAID, repeatNext } from '../lib/modes';
  import { WAY_SAID, wayNow } from '../lib/shuffleMemory.svelte';
  import Icon from './Icon.svelte';
  import Menu, { type MenuEntry } from './Menu.svelte';
  import ArtistCard from './ArtistCard.svelte';
  import Credits from './Credits.svelte';
  import NextUp from './NextUp.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, tickMs = 500 }: { spotify: SpotifyAdapter; tickMs?: number } = $props();

  // svelte-ignore state_referenced_locally (the adapter is fixed for the sidebar's life)
  const player = createPlayer(spotify, tickMs);
  // svelte-ignore state_referenced_locally
  const queue = createQueue(spotify, tickMs * 2);
  onDestroy(() => {
    player.stop();
    queue.stop();
  });

  // where the music plays, when it isn't here (Spotify's "Playing on …" bar), looked at as the player is
  // svelte-ignore state_referenced_locally
  let away = $state.raw<Device | null>(spotify.playingOn());
  const lookAway = () => {
    const d = spotify.playingOn();
    if (d?.id !== away?.id || d?.name !== away?.name) away = d;
  };
  // svelte-ignore state_referenced_locally
  const awayTimer = every(lookAway, Math.max(tickMs, 1000));
  onDestroy(awayTimer);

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
  // a cover opens its page flying to its place there (lib/fly.ts); a name just opens it
  const open = (uri: string | undefined, from?: Element) => {
    if (uri && pageOf(uri)) void flyTo(spotify, uri, from);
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

  /** the song into a playlist, with Undo beside the word of it when it can be undone */
  const addTo = (p: { uri: string; name: string }, t: { uri: string }) =>
    void spotify.addToPlaylist(p.uri, [t.uri]).then(
      (from) => (from === null ? say(`Added to ${p.name}`) : offerUndo(spotify, { uri: p.uri, uris: [t.uri], from, text: `Added to ${p.name}` })),
      () => say("Spotify didn't take that. Try again."),
    );

  const volume = $derived(now.muted ? 0 : Math.round(now.volume * 100));

  // the open menu: ＋'s "Add to…" or the devices, under the button that opened it
  let menu = $state<{ title: string; entries: MenuEntry[]; anchor: HTMLElement; empty?: string } | null>(null);

  async function openAdd(e: MouseEvent): Promise<void> {
    const anchor = e.currentTarget as HTMLElement;
    const t = track;
    if (!t) return;
    if (menu?.anchor === anchor) return void (menu = null);
    const toQueue: MenuEntry = { label: 'Add to queue', icon: 'queue', run: () => void queueUp(spotify, [t.uri], `${short(t.name)} added to the queue`).then(queue.refresh, () => say("Spotify didn't take that. Try again.")) };
    menu = { title: `Add ${t.name} to…`, entries: [toQueue], anchor };
    const lists = await spotify.playlists().catch(() => []);
    if (menu?.anchor !== anchor) return;
    menu = {
      ...menu,
      entries: [
        toQueue,
        ...lists.map((p, i): MenuEntry => ({ label: p.name, icon: 'crate', separated: i === 0, run: () => addTo(p, t) })),
      ],
    };
  }

  // ── Intentional / Free, and the lock chip (#7) ──
  const locked = $derived(isOn(locks.lock, locks.now));
  const fromAlbum = $derived(!!lockableNow(now));
  // the chip shakes on each refusal (restarted by a new key)
  let chip = $state<HTMLElement>();
  let shook = locks.shake;
  $effect(() => {
    if (locks.shake === shook || !chip) return;
    shook = locks.shake;
    chip.classList.remove('shake');
    void chip.offsetWidth;
    chip.classList.add('shake');
  });
  function openLock(e: MouseEvent): void {
    // Option-click: what the lock sees, copied to paste back
    if (e.altKey) return void spotify.copy(lockReport()).then(() => say('Lock report copied. Paste it to Claude.'), () => say("Couldn't copy the report."));
    const anchor = e.currentTarget as HTMLElement;
    if (menu?.anchor === anchor) return void (menu = null);
    if (locked) return void say(heldText(locks.lock!, locks.now));
    menu = { ...lockMenu(fromAlbum, { failed: say, locked: () => player.refresh() }), anchor };
  }
  const stepOr = (dir: 'next' | 'previous') => act(() => lockedStep(dir) || (dir === 'next' ? spotify.next() : spotify.previous()));

  async function openDevices(e: MouseEvent): Promise<void> {
    const anchor = e.currentTarget as HTMLElement;
    if (menu?.anchor === anchor) return void (menu = null);
    const list = await spotify.devices().catch(() => []);
    menu = {
      title: 'Play on',
      anchor,
      empty: 'No devices found. Open Spotify on another one.',
      entries: list.map((d) => ({
        label: d.name,
        icon: d.type === 'computer' ? 'devices' : 'vol',
        checked: d.active,
        run: () =>
          d.active
            ? undefined
            : void spotify.transferTo(d.id).then(
                () => {
                  lookAway();
                  player.refresh();
                  queue.refresh();
                  say(spotify.playingOn() ? `Playing on ${d.name}` : 'Playing on this computer');
                },
                () => say("Spotify didn't move the music. Try again."),
              ),
      })),
    };
  }
</script>

<div class="room">
  <aside class="player" class:idle={!track} aria-label="Player">
    {#if track}
      <button class="pk-rec" type="button" onclick={openFullScreen} aria-label="Open {track.album.name} full screen" title="Full screen">
        <span class="pk-slv" aria-hidden="true">
          <Sleeve image={track.coverUrl} title={track.album.name} record spinning={!now.paused} press={settings.press} labelStyle={settings.labelStyle} label="{artist?.name ?? ''} ★ {track.album.name} ★" />
        </span>
      </button>
      <span class="pk-i">
        <h2 class="pk-t">
          <button class="name link" type="button" onclick={(e) => open(track.album.uri, e.currentTarget)} title="Open {track.album.name}">{track.name}</button>
        </h2>
        {#if artist}
          <button class="by link" type="button" onclick={(e) => open(artist.uri, e.currentTarget)}>{artist.name}</button>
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
        <button class="cb sm" class:sel={now.shuffle} class:cant={now.cant?.shuffle} type="button" onclick={() => pressShuffle(spotify, player.refresh)} aria-label="Shuffle" aria-pressed={now.shuffle} title={WAY_SAID[wayNow(now)]}><Icon name={now.smart ? 'smart' : 'shuffle'} size={16} /></button>
        <button class="cb" type="button" onclick={stepOr('previous')} aria-label="Previous"><Icon name="prev" size={18} /></button>
        <button class="cb big" type="button" onclick={act(() => spotify.togglePlay())} aria-label={now.paused ? 'Play' : 'Pause'}>
          <Icon name={now.paused ? 'play' : 'pause'} size={18} />
        </button>
        <button class="cb" type="button" onclick={stepOr('next')} aria-label="Next"><Icon name="next" size={18} /></button>
        <button class="cb sm" class:sel={now.repeat !== 'off'} class:cant={!repeatNext(now)} data-one={now.repeat === 'track'} type="button" onclick={() => pressRepeat(spotify, player.refresh)} aria-label={REPEAT_SAID[now.repeat]} title={REPEAT_SAID[now.repeat]}>
          <Icon name="repeat" size={16} />
        </button>
      </span>
      <span class="pk-more">
        <button class="ib" class:sel={now.liked} type="button" aria-pressed={now.liked} aria-label={now.liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'} title={now.liked ? 'Liked' : 'Like'}
          onclick={() => tried(spotify.setLiked(track.uri, !now.liked), now.liked ? 'Taken out of Liked Songs' : 'Added to Liked Songs')}>
          <Icon name={now.liked ? 'hearted' : 'heart'} size={16} />
        </button>
        <button class="ib" class:open={menu?.title.startsWith('Add')} type="button" onclick={openAdd} aria-label="Add {track.name} to…" aria-haspopup="menu" title="Add to queue or a playlist"><Icon name="plus" size={16} /></button>
        <button class="ib" class:open={menu?.title === 'Play on'} class:sel={!!away} type="button" onclick={openDevices} aria-label="Devices" aria-haspopup="menu" title="Play on another device"><Icon name="devices" size={16} /></button>
        <button class="ib" type="button" onclick={openFullScreen} aria-label="Full screen" title="Full screen, lyrics"><Icon name="expand" size={16} /></button>
        <SleepButton class="glass" />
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
      {#if locks.ask && !locked}
        <span class="ask" role="group" aria-label="Lock {locks.ask.name}?">
          <span class="ask-q"><Icon name="lock" size={13} /> Lock <b>{locks.ask.name}</b>?</span>
          <span class="ask-a">
            <button type="button" class="pri" onclick={() => void lockNow('album')}>Whole {locks.ask.source === 'playlist' ? 'playlist' : 'album'}</button>
            {#each MINUTES as m (m)}<button type="button" onclick={() => void lockNow('time', m)}>{m === 60 ? '1 hour' : `${m} min`}</button>{/each}
            <button type="button" onclick={notNow}>Not now</button>
          </span>
        </span>
      {/if}
      <span class="pk-mode">
        <span class="modes" role="group" aria-label="Listening">
          <button type="button" aria-pressed={locks.mode === 'intentional'} onclick={(e) => (e.altKey ? void spotify.copy(lockReport()).then(() => say('Lock report copied. Paste it to Claude.')) : setMode('intentional'))}>Intentional</button>
          <button type="button" aria-pressed={locks.mode === 'free'} onclick={() => setMode('free')}>Free</button>
        </span>
        {#if locks.mode === 'intentional'}
          <button class="lockchip" class:on={locked} class:open={menu?.title === 'Lock this record'} bind:this={chip} type="button" onclick={openLock} aria-haspopup={locked ? undefined : 'menu'}
            title={locked ? heldText(locks.lock!, locks.now) : 'Lock this record'}>
            <Icon name="lock" size={13} />{chipText(locks.lock, locks.now)}
          </button>
        {/if}
      </span>
      {#if away}
        <button class="away" type="button" onclick={openDevices} aria-haspopup="menu" title="Play on another device">
          <Icon name={away.type === 'computer' ? 'devices' : 'vol'} size={14} />Playing on {away.name}
        </button>
      {/if}
      <p class="said" aria-live="polite">{locks.said || said}</p>
    {:else}
      <span class="pk-none">
        <b>Nothing playing</b>
        <span class="status">Ready. Pick a record.</span>
      </span>
    {/if}
  </aside>
  <!-- under the player: what's next, then about the artist and the credits (as Spotify's Now playing panel has them,
       the queue moved up) -->
  <div class="cards">
    <NextUp {spotify} {queue} from={now.contextUri?.startsWith('spotify:album:') ? (track?.album.name ?? '') : ''} />
    {#if artist?.uri}<ArtistCard {spotify} uri={artist.uri} onopen={open} />{/if}
    {#if track}<Credits artists={track.artists} onopen={open} />{/if}
  </div>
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
  .cards {
    display: grid;
    gap: 10px;
    margin-top: 10px;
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
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-card);
    text-align: center;
    min-width: 0;
  }
  .player.idle {
    padding: 22px 16px;
  }
  /* (a button: it opens the full-screen player) */
  .pk-rec {
    position: relative;
    display: block;
    width: 216px;
    height: 144px;
    margin-bottom: 6px;
    padding: 0;
    border: 0;
    background: none;
  }
  .pk-rec:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
    border-radius: var(--sk-row-r, 8px);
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
    unicode-bidi: plaintext;
    max-width: 100%;
  }
  .pk-i .by {
    padding: 0;
    border: 0;
    background: none;
    font: var(--sk-slant, italic) 400 15px var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    color: var(--nib-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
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
    /* the play knob: dark in a dark room, cream in a light one (nibify.css --nib-knob) */
    width: 46px;
    height: 46px;
    background: var(--nib-knob);
    color: var(--nib-on-knob);
    box-shadow: var(
      --sk-play-edge,
      0 0 0 1px var(--nib-knob-rim),
      0 8px 22px -6px rgba(0, 0, 0, 0.8),
      0 0 26px -6px color-mix(in srgb, var(--nib-amb) 60%, transparent)
    );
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
  /* (Spotify doesn't allow it for what's playing, lib/modes.ts) */
  .cb.cant {
    opacity: 0.38;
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
  /* "Playing on …": the music is on another device, as Spotify's own bar says */
  .away {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    align-self: flex-start;
    margin-top: 6px;
    padding: 5px 11px;
    border: 1px solid var(--nib-brass);
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
    color: var(--nib-ink);
    font: 600 12px 'Manrope', sans-serif;
    cursor: pointer;
  }
  /* the start question */
  .ask {
    display: grid;
    gap: 6px;
    margin-top: 8px;
    padding: 10px 12px;
    border: 1px solid var(--nib-brass);
    border-radius: var(--sk-row-r, 12px);
    background: color-mix(in srgb, var(--nib-brass) 10%, transparent);
    font-size: 13px;
  }
  .ask-q {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--nib-ink);
  }
  .ask-a {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .ask-a button {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 4px 10px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    font: 600 12px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .ask-a .pri {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 22%, transparent);
  }
  /* Intentional / Free, and the lock chip (#7) */
  .pk-mode {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }
  .modes {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--nib-line);
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
  }
  .modes button,
  .lockchip {
    border: 0;
    background: none;
    color: var(--nib-muted);
    padding: 5px 11px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    font: 600 12px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .modes button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--nib-brass) 22%, transparent);
    color: var(--nib-ink);
  }
  .lockchip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid var(--nib-line);
    font-variant-numeric: tabular-nums;
  }
  .lockchip:hover,
  .lockchip.open {
    color: var(--nib-ink);
  }
  .lockchip.on {
    border-color: var(--nib-brass);
    color: var(--nib-brass);
  }
  .lockchip:global(.shake) {
    animation: shake 0.4s;
  }
  @keyframes shake {
    20%,
    60% {
      transform: translateX(-4px);
    }
    40%,
    80% {
      transform: translateX(4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lockchip:global(.shake) {
      animation: none;
    }
  }
  .said {
    min-height: 18px;
    margin: 0;
    font: var(--sk-slant, italic) 400 13px var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    color: var(--nib-brass);
  }

  /* nothing playing (niben.no's empty "Spilles nå") */
  .pk-none {
    display: grid;
    gap: 4px;
  }
  .pk-none b {
    font: var(--sk-weight, 500) 22px var(--nib-display, 'Fraunces'), serif;
  }
  .status {
    color: var(--nib-muted);
    font-size: 14px;
  }
</style>
