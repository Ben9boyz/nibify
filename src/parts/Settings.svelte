<!--
  Settings, the one ⚙'s panel. Down its left the places (Home, Turntable, Colours, Player, Help; the 3D shelf first of all, but
  only while you're at it); on its right that place's settings, in cards named after what they change: a name to the left,
  the choice to the right, large enough to read across a table. Only what's likely to be changed is in sight, the rest
  behind More (the owner's asks). It fills the window; what's right of the choices shows what they do as they're made:
  the window itself, small, or the turntable. The shelf's own change the shelf, which is seen there instead. Home's and the shelf's own settings are kept where they always were and applied live (lib/views.ts);
  the last row opens that view's own panel, whose button is hidden now.
-->
<script lang="ts">
  import { drawnSlowly } from '../lib/drawnBy';
  import { clearBehind } from '../lib/fullscreen';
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
  import { ALBUM_OPENS, ALBUM_OPENS_SAID, ALBUM_COLUMNS, flipColumn, LIST_COLUMNS, PER_ROW, setAlbumOpens, setLabels, setPerRow, setRecordPeeks, setSleeveFlies, setCoverLine, setRowsLinked, settings, type AlbumOpens, type Labels } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import HomeChoice from './HomeChoice.svelte';
  import KeysTab from './KeysTab.svelte';
  import More from './More.svelte';
  import LibraryTab from './LibraryTab.svelte';
  import PlayerTab from './PlayerTab.svelte';
  import RecordLook from './RecordLook.svelte';
  import RoomTab from './RoomTab.svelte';
  import SettingCards from './SettingCards.svelte';
  import TurntablePreview from './TurntablePreview.svelte';
  import Switch from './Switch.svelte';
  import Ticks from './Ticks.svelte';
  import WindowPreview from './WindowPreview.svelte';

  let { spotify, onclose }: { spotify: SpotifyAdapter; onclose: () => void } = $props();

  type Side = 'room' | 'record' | 'player' | '2d' | '3d' | 'keys';
  // where you are as it opens (the panel is new each time)
  const here = untrack(() => spotify.location());
  const onShelf = here.startsWith('/cd-shelf');
  const SIDES: [Side, string, IconName][] = [
    // (the shelf's own only while you're at it: anywhere else there's nothing to see them change)
    ...(onShelf ? [['3d', '3D shelf', 'cdplayer'] as [Side, string, IconName]] : []),
    ['2d', 'Home', 'house'],
    ['record', 'Turntable', 'turntable'],
    ['room', 'Colours', 'paint'],
    ['player', 'Player', 'play'],
    ['keys', 'Help', 'keyboard'],
  ];
  const NAMES = [
    ['under', 'Under the cover'],
    ['hover', 'On hover'],
  ] as const;
  // (asked when the panel has opened: the first time takes a moment)
  let slowly = $state(false);
  $effect(() => {
    const t = setTimeout(() => (slowly = drawnSlowly()), 400);
    return () => clearTimeout(t);
  });
  let side = $state<Side>(SIDES[0]![0]);

  let twoD = $state<TwoD>(untrack(() => read2D(spotify)));
  let threeD = $state<ThreeD>(read3D());
  const flip2D = (key: string) => (twoD = set2D(spotify, { [key]: !twoD[key] }));
  const pick3D = (key: string, value: unknown) => (threeD = set3D({ [key]: value }));
  let quality = $state<Quality>(readQuality());

  // (Spotify's views away, so only the room is behind; the shelf's settings are judged by the shelf)
  const cleared = $derived(side !== '3d');
  $effect(() => (cleared ? clearBehind() : undefined));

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
    <h3>Settings</h3>
    <button class="ib" type="button" onclick={onclose} aria-label="Close"><Icon name="x" size={20} /></button>
  </div>
  <div class="sides" role="tablist" aria-label="Places" style="--at: {SIDES.findIndex(([s]) => s === side)}; --of: {SIDES.length}">
    {#each SIDES as [s, name, icon] (s)}
      <button
        type="button"
        role="tab"
        id="nib-side-{s}"
        aria-controls="nib-sidepanel"
        aria-selected={side === s}
        tabindex={side === s ? 0 : -1}
        onclick={() => (side = s)}
        onkeydown={onTabKey}><Icon name={icon} size={20} />{name}</button
      >
    {/each}
    <span class="needle" aria-hidden="true"></span>
  </div>

  {#if slowly}<p class="slowly">Your graphics card isn’t in use. Turn on hardware acceleration in Spotify’s own settings, and start Spotify again.</p>{/if}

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
      <SettingCards>
        {#if side === 'room'}
          <RoomTab {spotify} cover={on} />
        {:else if side === 'player'}
          <PlayerTab />
        {:else if side === 'record'}
          <RecordLook cover={on} previewed />
        {:else if side === 'keys'}
          <KeysTab {onclose} />
        {:else if side === '2d'}
          <HomeChoice {spotify} />
          <!-- (all of nibify's own covers, which with Spotify's Home aren't there: only what works then too is left) -->
          {#if settings.home === 'nibify'}
          <section>
            <h4>Covers</h4>
            <div class="rows" class:linked={settings.rowsLinked}>
              {@render perRow('Playlists', 'playlists', settings.perRow)}
              {@render perRow('Albums', 'albums', settings.perRowAlbums)}
              <button type="button" class="tie" aria-pressed={settings.rowsLinked} aria-label="Keep playlists and albums the same" title={settings.rowsLinked ? 'Kept the same. Press to set each on its own.' : 'Keep playlists and albums the same'} onclick={() => setRowsLinked(!settings.rowsLinked)}><Icon name="link" size={15} /></button>
            </div>
            <Chips label="Names" options={NAMES} value={settings.labels} onpick={(v: Labels) => setLabels(v)} />
            {@render compact('showPlays')}
            <Switch label="Progress around covers" hint="A line for how far you are in an album or playlist." on={settings.coverLine} onflip={setCoverLine} />
          </section>
          <section>
            <h4>Opening an album</h4>
            <Chips label="An album opens" options={ALBUM_OPENS} value={settings.albumOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v)} hint={ALBUM_OPENS_SAID[settings.albumOpens]} />
            {#if settings.albumOpens === 'sleeve'}
              <Switch label="Sleeve flies out" hint="Off, it opens and closes in place." on={settings.sleeveFlies} onflip={() => setSleeveFlies(!settings.sleeveFlies)} />
            {/if}
            {#if settings.albumOpens !== 'pull'}
              <Switch label="Record peeking out" on={settings.recordPeeks} onflip={() => setRecordPeeks(!settings.recordPeeks)} />
            {/if}
          </section>
          <section>
            <h4>Columns</h4>
            <Ticks label="Songs on an album" options={ALBUM_COLUMNS} off={settings.albumWithout} onflip={(c) => flipColumn('albumWithout', c)} />
            <Ticks label="Songs in a playlist" options={LIST_COLUMNS} off={settings.listWithout} onflip={(c) => flipColumn('listWithout', c)} />
          </section>
          <LibraryTab />
          {/if}
          <section class="bare">
            <More label="More">
              {#if settings.home === 'nibify'}{@render compact('splitPlaylists')}{/if}
              {@render compact('seasons')}
              {@render compact('recordPlays')}
              <button type="button" class="more" onclick={everythingElse}><span>Import your plays, language…</span><Icon name="forward" size={16} /></button>
            </More>
          </section>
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
          <section class="bare">
            <button type="button" class="more" onclick={everythingElse}><span>Language, diagnostics…</span><Icon name="forward" size={16} /></button>
          </section>
        {/if}
      </SettingCards>
    {/key}
  </div>
  {#if side === 'record'}
    <div class="stage"><TurntablePreview {spotify} big /></div>
  {:else if side !== '3d'}
    <div class="stage"><WindowPreview {spotify} near={side === 'player' ? 'panel' : ''} plays={!!twoD.showPlays} /></div>
  {/if}
</div>

<style>
  .settings {
    display: grid;
    grid-template: 'head head stage' auto 'sides body stage' minmax(0, 1fr) 'slowly body stage' auto / 244px clamp(470px, 36vw, 720px) minmax(0, 1fr);
    height: 100%;
    position: relative;
    isolation: isolate;
    color: var(--nib-ink);
    font: 16px/1.4 'Manrope', sans-serif;
    /* (what a setting does: smaller than its name, and as easy to read) */
    --set-said: color-mix(in srgb, var(--nib-ink) 80%, transparent);
  }
  /* the sheet the choices are on, in the room's panel colour, and over it what the theme's own panels are made of */
  .settings::before,
  .settings::after {
    content: '';
    grid-area: 1 / 1 / -1 / 3;
    z-index: -1;
    pointer-events: none;
    background: var(--nib-panel);
    box-shadow:
      1px 0 0 var(--nib-line),
      24px 0 60px -30px color-mix(in srgb, var(--nib-shadow) 70%, transparent);
  }
  .settings::after {
    background: var(--sk-panel, var(--nib-texture, none));
    box-shadow: none;
  }
  .stage {
    grid-area: stage;
    display: grid;
    min-width: 0;
    min-height: 0;
    /* (clear of Windows' own buttons) */
    padding: 64px clamp(24px, 2.6vw, 72px);
    animation: come 0.35s ease-out;
  }
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  .head {
    grid-area: head;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24px 28px 18px;
  }
  .head h3 {
    margin: 0;
    font: var(--sk-weight, 500) 30px/1.05 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: -0.01em;
  }
  .ib {
    width: 38px;
    height: 38px;
    border-radius: var(--sk-btn-r, 50%);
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
    --h: 52px;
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
    border-radius: var(--sk-row-r, 12px);
    background: none;
    color: var(--set-said);
    font: 600 16px/1.2 'Manrope', sans-serif;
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
    border-radius: var(--sk-row-r, 12px);
    background: var(--sk-nav, var(--sk-row, var(--nib-glass2)));
    transform: translateY(calc(var(--at) * 100%));
    transition: transform 0.3s cubic-bezier(0.3, 1.2, 0.5, 1);
  }

  .slowly {
    grid-area: slowly;
    margin: 12px 16px 20px;
    padding: 14px 16px;
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-glass);
    font-size: 14px;
    line-height: 1.45;
  }

  .body {
    grid-area: body;
    min-height: 0;
    overflow: auto;
    padding: 0 28px 36px 12px;
    /* (by the keyboard, what's come to isn't left right at the edge, its ring cut) */
    scroll-padding: 24px 0;
    container: setting / inline-size;
    scrollbar-width: thin;
    scrollbar-color: var(--nib-glass2) transparent;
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
    color: var(--set-said);
    font-size: 14.5px;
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
    top: 68px;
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
    background: color-mix(in srgb, var(--nib-ink) 7%, transparent);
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
    border-radius: var(--sk-pill-r, 999px);
    font: 600 14.5px 'Manrope', sans-serif;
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
    width: 32px;
    height: 32px;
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
    width: 100%;
    background: none;
    color: var(--nib-ink);
    font: 600 16px/1.4 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .more:hover {
    color: var(--nib-brass);
  }
  .more:focus-visible,
  .auto:focus-visible,
  .wall:focus-visible,
  .ib:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }

  /* less room: what they do over the choices */
  @media (max-width: 1100px) {
    .settings {
      /* (the picture's height is the second row's alone, or the places went down with it) */
      grid-template: 'head stage' 80px 'sides stage' minmax(30vh, auto) 'sides body' minmax(0, 1fr) / 214px minmax(0, 1fr);
    }
    .stage {
      padding: 24px 28px 18px 12px;
    }
    .slowly {
      display: none;
    }
  }

  /* a narrow window: the places along the top, a picture over each name */
  @media (max-width: 700px) {
    .settings {
      grid-template: 'head' auto 'sides' auto 'stage' auto 'body' minmax(0, 1fr) / minmax(0, 1fr);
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
      font-size: 12.5px;
    }
    .needle {
      left: 0;
      right: auto;
      width: calc(100% / var(--of));
      height: 56px;
      transform: translateX(calc(var(--at) * 100%));
    }
    .settings::before,
    .settings::after {
      grid-column-end: 2;
    }
    .stage {
      height: 32vh;
      padding: 14px 12px 0;
    }
    .body {
      padding: 14px 12px 24px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .needle {
      transition: none;
    }
  }
</style>
