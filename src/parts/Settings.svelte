<!--
  Settings, the one ⚙'s panel. A side is a place on screen (Room, Player, Record, Library, 2D, 3D), and the keys, down the panel's left;
  on its right that place's settings, in cards named after what they change (the owner's ask: more room, and things moved
  to where they belong; #21's Look, Behaviour, Layout on every side before). In a narrow window the sides go along the
  top. 2D and 3D hold those views' own settings, kept where they always were and applied live (lib/views.ts). Lite mode
  touches every place, so it sits under the sides, on each. It opens on the side of the view you are in, else Room.
  "Everything else" opens that view's own panel, whose button is hidden now.
-->
<script lang="ts">
  import { drawnSlowly } from '../lib/drawnBy';
  import { keepInside } from '../lib/focus';
  import { tick, untrack } from 'svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import {
    openOwnPanel,
    read2D,
    read3D,
    set2D,
    set3D,
    QUALITIES,
    readQuality,
    setQuality,
    THREED_SECTIONS,
    THREED_OWN_BUTTON,
    TWOD_ITEMS,
    TWOD_OWN_BUTTON,
    WALLS,
    type Quality,
    type ThreeD,
    type TwoD,
  } from '../lib/views';
  import { PER_ROW, setAlbumOpens, setFillView, setLabels, setLite, setPerRow, setRowsLinked, settings, type AlbumOpens, type Labels } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import KeysTab from './KeysTab.svelte';
  import LibraryTab from './LibraryTab.svelte';
  import PlayerTab from './PlayerTab.svelte';
  import RecordLook from './RecordLook.svelte';
  import RoomTab from './RoomTab.svelte';
  import Switch from './Switch.svelte';

  let { spotify, onclose }: { spotify: SpotifyAdapter; onclose: () => void } = $props();

  type Side = 'room' | 'player' | 'record' | 'library' | '2d' | '3d' | 'keys';
  const SIDES: [Side, string, IconName][] = [
    ['room', 'Room', 'paint'],
    ['player', 'Player', 'play'],
    ['record', 'Record', 'turntable'],
    ['library', 'Library', 'crate'],
    ['2d', '2D', 'house'],
    ['3d', '3D', 'cdplayer'],
    ['keys', 'Shortcuts', 'keyboard'],
  ];
  const NAMES = [
    ['under', 'Under the cover'],
    ['hover', 'On hover'],
  ] as const;
  const OPENS = [
    ['drop', 'Drop-down'],
    ['pull', 'Spotify’s page'],
    ['sleeve', 'Nibify’s sleeve'],
  ] as const;
  const OPENS_SAID: Record<AlbumOpens, string> = {
    drop: 'Its songs open under its row, iTunes style.',
    pull: 'The cover turns over into Spotify’s own page for it, floating over the 2D view. Back, or a click beside it, turns it home.',
    sleeve: 'The record comes out, turns over to its songs and fills the view, and goes back when you close it.',
  };
  /** what Spotify's page does with Fill the view on (#24) */
  const OPENS_FILLED = 'Spotify’s own page for it fills the view, as any Spotify page. Back goes home.';
  // the side opened on, and the views' settings as they were when it opened (the panel is new each time)
  const here = untrack(() => spotify.location());
  // (asked when the panel has opened: the first time takes a moment)
  let slowly = $state(false);
  $effect(() => {
    const t = setTimeout(() => (slowly = drawnSlowly()), 400);
    return () => clearTimeout(t);
  });
  let side = $state<Side>(here.startsWith('/cd-shelf') ? '3d' : here.startsWith('/accueil') ? '2d' : 'room');

  let twoD = $state<TwoD>(untrack(() => read2D(spotify)));
  let threeD = $state<ThreeD>(read3D());
  const flip2D = (key: string) => (twoD = set2D(spotify, { [key]: !twoD[key] }));
  const pick3D = (key: string, value: unknown) => (threeD = set3D({ [key]: value }));
  let quality = $state<Quality>(readQuality());
  const SAID: Record<Side, string> = {
    room: 'The colours all round Spotify.',
    player: 'Where the music is steered from, and how you listen.',
    record: 'The record and the turntable, wherever they turn.',
    library: 'Your playlists, beside the 2D and 3D views.',
    '2d': 'The covers, and what a click on one does.',
    '3d': 'The shelf, its room and its light.',
    keys: 'What you can drag, and what the keys do.',
  };

  let box = $state<HTMLElement>();
  /** the cover of the record playing, which the small records take their colours from */
  let on = $state(untrack(() => spotify.nowPlaying().track?.coverUrl ?? null));
  $effect(() => spotify.onSongChange(() => (on = spotify.nowPlaying().track?.coverUrl ?? null)));
  $effect(() => {
    void tick().then(() => box?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  });

  // (Tab goes round in here: on past the last, it went to what lies hidden behind the panel)
  $effect(() => (box ? keepInside(box) : undefined));

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      onclose();
    }
  }
  // the arrow keys between the sides, as tabs go
  function onTabKey(e: KeyboardEvent): void {
    const on = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    if (!on && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = SIDES.findIndex(([s]) => s === side);
    side = SIDES[(i + (on ? 1 : SIDES.length - 1)) % SIDES.length]![0];
    void tick().then(() => box?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  }

  function everythingElse(): void {
    onclose();
    // after this panel is gone, so the view's own panel isn't under it
    setTimeout(() => openOwnPanel(side === '3d' ? THREED_OWN_BUTTON : TWOD_OWN_BUTTON));
  }
</script>

<!-- (before what lies under it, an open album say, which listens from the start: it closed instead) -->
<svelte:window onkeydowncapture={onkeydown} />

<div class="settings" role="dialog" aria-label="Settings" id="nibify-settings-panel" bind:this={box}>
  <div class="head">
    <h3>Tune the room</h3>
    <button class="ib" type="button" onclick={onclose} aria-label="Close"><Icon name="x" size={18} /></button>
  </div>
  <div class="sides" role="tablist" aria-label="Sides" style="--at: {SIDES.findIndex(([s]) => s === side)}; --of: {SIDES.length}">
    {#each SIDES as [s, name, icon] (s)}
      <button
        type="button"
        role="tab"
        id="nib-side-{s}"
        aria-controls="nib-sidepanel"
        aria-selected={side === s}
        tabindex={side === s ? 0 : -1}
        onclick={() => (side = s)}
        onkeydown={onTabKey}><Icon name={icon} size={18} />{name}</button
      >
    {/each}
    <span class="needle" aria-hidden="true"></span>
  </div>

  <div class="lite">
    <Switch label="Lite mode" hint="For a slow computer: no blur, still records, straight covers, and albums open as Spotify’s own page." on={settings.lite} onflip={setLite} />
    {#if slowly}<p class="slowly">Your graphics card isn’t in use. Turn on hardware acceleration in Spotify’s own settings, and start Spotify again.</p>{/if}
  </div>

{#snippet perRow(label: string, of: 'playlists' | 'albums', n: number)}
  <div class="field">
    <span class="top"><span class="lbl">{label} per row</span><span class="val">{n || 'As many as fit'}</span></span>
    <div class="range">
      <button type="button" class="auto" aria-label="{label}: Auto, as many as fit" aria-pressed={n === 0} onclick={() => setPerRow(0, of)}>Auto</button>
      <input
        type="range"
        aria-label="{label} per row"
        min={PER_ROW.min}
        max={PER_ROW.max}
        step="1"
        value={n || 10}
        class:off={n === 0}
        style:--done="{(((n || 10) - PER_ROW.min) / (PER_ROW.max - PER_ROW.min)) * 100}%"
        oninput={(e) => setPerRow(Number(e.currentTarget.value), of)}
      />
    </div>
  </div>
{/snippet}

  {#snippet compact(key: keyof typeof TWOD_ITEMS)}
    {@const o = TWOD_ITEMS[key]}
    <Switch label={o.label} hint={o.hint ?? ''} on={!!twoD[key]} onflip={() => flip2D(key)} />
  {/snippet}
  <div class="body" role="tabpanel" id="nib-sidepanel" aria-labelledby="nib-side-{side}">
    {#key side}
      <div class="groove">
        <p class="place">{SAID[side]}</p>
        {#if side === 'room'}
          <RoomTab />
        {:else if side === 'player'}
          <PlayerTab />
        {:else if side === 'record'}
          <RecordLook cover={on} />
        {:else if side === 'library'}
          <LibraryTab />
        {:else if side === 'keys'}
          <KeysTab />
        {:else if side === '2d'}
          <section>
            <h4>Covers</h4>
            <div class="rows" class:linked={settings.rowsLinked}>
              {@render perRow('Playlists', 'playlists', settings.perRow)}
              {@render perRow('Albums', 'albums', settings.perRowAlbums)}
              <button type="button" class="tie" aria-pressed={settings.rowsLinked} aria-label="Keep playlists and albums the same" title={settings.rowsLinked ? 'Kept the same. Press to set each on its own.' : 'Keep playlists and albums the same'} onclick={() => setRowsLinked(!settings.rowsLinked)}><Icon name="link" size={15} /></button>
            </div>
            <Chips label="Names" options={NAMES} value={settings.labels} onpick={(v: Labels) => setLabels(v)} />
          </section>
          <section>
            <h4>Albums and playlists</h4>
            <Chips label="An album opens" options={OPENS} value={settings.albumOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v)} hint={settings.albumOpens === 'pull' && settings.fillView ? OPENS_FILLED : OPENS_SAID[settings.albumOpens]}>
              {#snippet extra()}
                {#if settings.albumOpens === 'pull'}
                  <button type="button" class="auto fill" aria-pressed={settings.fillView} onclick={() => setFillView(!settings.fillView)}>Fill the view</button>
                {/if}
              {/snippet}
            </Chips>
            {@render compact('splitPlaylists')}
            {@render compact('seasons')}
          </section>
          <section>
            <h4>Your plays</h4>
            {@render compact('showPlays')}
            {@render compact('recordPlays')}
          </section>
          <button type="button" class="more" onclick={everythingElse}><span>Everything else in the 2D view<small>stats import, language…</small></span><Icon name="forward" size={16} /></button>
        {:else}
          {#each THREED_SECTIONS as [title, items] (title)}
              <section>
                <h4>{title}</h4>
                {#each items as o (o.key)}
                  {#if o.key === 'quality'}
                    <Chips label={o.label} options={QUALITIES} value={quality} onpick={(v: Quality) => (quality = setQuality(v))} hint={o.hint} />
                  {:else if o.key === 'wall'}
                    <div class="wallpick">
                      <span class="lbl">{o.label}</span>
                      <div class="walls" role="radiogroup" aria-label="Wall">
                        <button type="button" role="radio" class="wall own" aria-checked={!threeD.wall} aria-label="The look's own wall" title="The look's own" onclick={() => pick3D('wall', '')}></button>
                        {#each WALLS as c (c)}
                          <button type="button" role="radio" class="wall" aria-checked={threeD.wall === c} aria-label="Wall {c}" title={c} style="--c: {c}" onclick={() => pick3D('wall', c)}></button>
                        {/each}
                      </div>
                    </div>
                  {:else if 'options' in o}
                    <Chips label={o.label} options={o.options} value={String(threeD[o.key])} onpick={(v: string) => pick3D(o.key, v)} hint={o.hint ?? ''} />
                  {:else}
                    <Switch label={o.label} hint={'hint' in o ? (o.hint ?? '') : ''} on={!!threeD[o.key]} onflip={(on) => pick3D(o.key, on)} />
                  {/if}
                {/each}
              </section>
          {/each}
          <button type="button" class="more" onclick={everythingElse}><span>Everything else on the shelf<small>language, diagnostics…</small></span><Icon name="forward" size={16} /></button>
        {/if}
      </div>
    {/key}
  </div>
</div>

<style>
  /* the back of a sleeve: the room's panel colour, the places along its top */
  .settings {
    display: grid;
    grid-template: 'head head' auto 'sides body' minmax(0, 1fr) 'lite body' auto / 248px minmax(0, 1fr);
    height: 100%;
    background: var(--nib-panel);
    color: var(--nib-ink);
    font: 14px 'Manrope', sans-serif;
  }
  .head {
    grid-area: head;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 22px 24px 16px;
  }
  .head h3 {
    margin: 0;
    font: italic 500 28px/1.05 'Fraunces', serif;
    letter-spacing: -0.01em;
  }
  .ib {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .ib:hover {
    background: var(--nib-glass2);
  }

  /* the places, one under the other */
  .sides {
    --at: 0;
    --h: 48px;
    grid-area: sides;
    position: relative;
    display: flex;
    flex-direction: column;
    padding: 0 16px;
    overflow-y: auto;
  }
  .sides button {
    position: relative;
    z-index: 1;
    flex: none;
    display: flex;
    align-items: center;
    gap: 14px;
    height: var(--h);
    padding: 0 16px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--nib-muted);
    font: 600 15px/1.2 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
    transition: color 0.2s;
  }
  .sides button:hover,
  .sides button[aria-selected='true'] {
    color: var(--nib-ink);
  }
  .sides button[aria-selected='true'] :global(svg) {
    color: var(--nib-brass);
  }
  .sides button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  /* under the one that's open, sliding over as you change */
  .needle {
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: var(--h);
    border-radius: 12px;
    background: var(--nib-glass2);
    transform: translateY(calc(var(--at) * 100%));
    transition: transform 0.3s cubic-bezier(0.3, 1.2, 0.5, 1);
  }

  /* Lite mode, under the sides on every one */
  .lite {
    grid-area: lite;
    margin: 12px 16px 20px;
    padding: 14px 16px;
    border-radius: 14px;
    background: var(--nib-glass);
  }
  .slowly {
    margin: 12px 0 0;
    padding-top: 12px;
    border-top: 1px solid var(--nib-line);
    color: var(--nib-ink);
    font-size: 13px;
    line-height: 1.4;
  }
  /* (a low window: in place of what Lite mode does, or it lay over the last sides) */
  @media (max-height: 760px) {
    .lite:has(.slowly) :global(small) {
      display: none;
    }
    .slowly {
      margin-top: 8px;
      padding-top: 8px;
    }
  }

  .body {
    grid-area: body;
    min-height: 0;
    overflow: auto;
    padding: 0 28px 32px 12px;
    scrollbar-width: thin;
    scrollbar-color: var(--nib-glass2) transparent;
  }
  .place {
    margin: 0 0 -4px;
    padding: 14px 0 0 2px;
    color: var(--nib-muted);
    font: italic 400 17px/1.3 'Fraunces', serif;
  }
  .groove {
    display: flex;
    flex-direction: column;
    animation: drop 0.25s ease-out;
  }
  @keyframes drop {
    from {
      opacity: 0;
    }
  }
  /* each heading, and its settings in a card, a hairline between them */
  .groove :global(section) {
    display: flex;
    flex-direction: column;
    padding-top: 24px;
  }
  .groove :global(section > :not(h4)) {
    padding: 16px 18px;
    border: 0 solid var(--nib-line);
    border-width: 0 1px 1px;
    background: color-mix(in srgb, var(--nib-ink) 3%, transparent);
  }
  .groove :global(section > :nth-child(2)) {
    border-top-width: 1px;
    border-radius: 14px 14px 0 0;
  }
  .groove :global(section > :last-child) {
    border-radius: 0 0 14px 14px;
  }
  .groove :global(section > :nth-child(2):last-child) {
    border-radius: 14px;
  }
  .groove :global(h4) {
    margin: 0 0 10px 2px;
    color: var(--nib-ink);
    font: 500 20px/1.2 'Fraunces', serif;
  }
  .field,
  .wallpick {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }
  .lbl {
    font-weight: 600;
  }
  .val {
    color: var(--nib-muted);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
  /* the two counts, and between them the link that keeps them the same: a line joins it to both while it does */
  .rows {
    position: relative;
    display: grid;
    gap: 20px;
  }
  .rows > :global(.field) {
    margin-right: 52px;
  }
  .rows::after {
    content: '';
    position: absolute;
    top: 62px;
    right: 34px;
    bottom: 32px;
    width: 14px;
    border: solid var(--nib-brass);
    border-width: 1.5px 1.5px 1.5px 0;
    border-radius: 0 10px 10px 0;
    opacity: 0;
    transform: scaleY(0.4);
    transition:
      opacity 0.2s,
      transform 0.4s cubic-bezier(0.3, 1.4, 0.5, 1);
    pointer-events: none;
  }
  .rows.linked::after {
    opacity: 1;
    transform: none;
  }
  .tie {
    position: absolute;
    z-index: 1;
    top: calc(50% + 12px);
    right: 17px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    margin-top: -17px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--nib-raised);
    box-shadow: inset 0 0 0 1px var(--nib-line);
    color: var(--nib-muted);
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }
  .tie:hover {
    color: var(--nib-ink);
  }
  .tie[aria-pressed='true'] {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .tie:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .range {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  /* (as the player's own lines) */
  .range input {
    flex: 1;
    min-width: 0;
    height: 20px;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  .range input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 4px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 14%, transparent) var(--done));
  }
  .range input::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    margin-top: -6px;
    border-radius: 50%;
    background: var(--nib-ink);
    box-shadow: 0 1px 4px color-mix(in srgb, var(--nib-shadow) 60%, transparent);
  }
  .range input:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
    border-radius: 6px;
  }
  .range input.off {
    opacity: 0.45;
  }
  .auto {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 12px;
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .auto:hover {
    background: var(--nib-glass2);
  }
  .auto[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }

  .walls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .wall {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 2px solid var(--nib-line);
    background: var(--c);
    padding: 0;
    cursor: pointer;
  }
  .wall.own {
    background: conic-gradient(var(--nib-brass) 0 25%, var(--nib-glass2) 0 50%, var(--nib-brass) 0 75%, var(--nib-glass2) 0);
  }
  .wall[aria-checked='true'] {
    border-color: var(--nib-brass);
    box-shadow: 0 0 0 2px var(--nib-panel), 0 0 0 4px var(--nib-brass);
  }

  /* the way to the view's own panel */
  .more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 18px;
    padding: 12px 14px;
    border: 1px solid var(--nib-line);
    border-radius: 14px;
    background: none;
    color: var(--nib-ink);
    font: 600 14px/1.35 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .more small {
    display: block;
    color: var(--nib-muted);
    font-size: 12.5px;
    font-weight: 500;
  }
  .more:hover {
    background: var(--nib-glass);
  }
  .more:focus-visible,
  .auto:focus-visible,
  .wall:focus-visible,
  .ib:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }

  /* a narrow window: the places along the top, a picture over each name */
  @media (max-width: 700px) {
    .settings {
      grid-template: 'head' auto 'sides' auto 'lite' auto 'body' minmax(0, 1fr) / minmax(0, 1fr);
    }
    .head {
      padding: 16px 18px 10px;
    }
    .sides {
      flex-direction: row;
      margin: 0 12px;
      padding: 0;
      overflow: visible;
    }
    .sides button {
      flex: 1 1 0;
      min-width: 0;
      flex-direction: column;
      justify-content: center;
      gap: 5px;
      height: 56px;
      padding: 0;
      font-size: 12px;
    }
    .needle {
      left: 0;
      right: auto;
      width: calc(100% / var(--of));
      height: 56px;
      transform: translateX(calc(var(--at) * 100%));
    }
    .lite {
      margin: 12px 12px 0;
      padding: 12px 14px;
    }
    .body {
      padding: 0 12px 24px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .groove {
      animation: none;
    }
    .needle {
      transition: none;
    }
  }
</style>
