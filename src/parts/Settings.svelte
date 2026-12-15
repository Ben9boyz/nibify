<!--
  Settings, the one ⚙'s panel, the window's full height (#21). One rule: a side is a place on screen (Room, Player,
  Record, Library, 2D, 3D: the record and the turntable a place of their own, the owner's ask), and inside it the headings are always Look, Behaviour, Layout, in that order, an empty one left
  out. 2D and 3D are those views' own settings, kept where they always were and applied live (lib/views.ts). Lite
  mode touches every place, so it sits under the sides, on each. It opens on the side of the view you are in, else
  Room. "Everything else" opens that view's own panel, whose button is hidden now.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import {
    openOwnPanel,
    read2D,
    read3D,
    set2D,
    set3D,
    HEADINGS,
    QUALITIES,
    readQuality,
    setQuality,
    THREED_GROUPS,
    THREED_OWN_BUTTON,
    TWOD_GROUPS,
    TWOD_OWN_BUTTON,
    WALLS,
    type Heading,
    type Quality,
    type ThreeD,
    type TwoD,
  } from '../lib/views';
  import { PER_ROW, setAlbumOpens, setFillView, setLabels, setLite, setPerRow, settings, type AlbumOpens, type Labels } from '../lib/settings.svelte';
  import Chips from './Chips.svelte';
  import Icon from './Icon.svelte';
  import LibraryTab from './LibraryTab.svelte';
  import PlayerTab from './PlayerTab.svelte';
  import RecordLook from './RecordLook.svelte';
  import RoomTab from './RoomTab.svelte';
  import Switch from './Switch.svelte';

  let { spotify, onclose }: { spotify: SpotifyAdapter; onclose: () => void } = $props();

  type Side = 'room' | 'player' | 'record' | 'library' | '2d' | '3d';
  const SIDES: [Side, string, string][] = [
    ['room', 'Room', 'A'],
    ['player', 'Player', 'B'],
    ['record', 'Record', 'C'],
    ['library', 'Library', 'D'],
    ['2d', '2D', 'E'],
    ['3d', '3D', 'F'],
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
  let side = $state<Side>(here.startsWith('/cd-shelf') ? '3d' : here.startsWith('/accueil') ? '2d' : 'room');

  let twoD = $state<TwoD>(untrack(() => read2D(spotify)));
  let threeD = $state<ThreeD>(read3D());
  const flip2D = (key: string) => (twoD = set2D(spotify, { [key]: !twoD[key] }));
  const pick3D = (key: string, value: unknown) => (threeD = set3D({ [key]: value }));
  let quality = $state<Quality>(readQuality());
  /** the 2D side's own settings (Nibify's, not compact's) come first under their heading */
  const has2D = (h: Heading) => h !== 'layout' || TWOD_GROUPS[h].length > 0;

  let box = $state<HTMLElement>();
  $effect(() => {
    void tick().then(() => box?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  });

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      onclose();
    }
  }
  // ← → between the sides, as tabs go
  function onTabKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = SIDES.findIndex(([s]) => s === side);
    side = SIDES[(i + (e.key === 'ArrowRight' ? 1 : SIDES.length - 1)) % SIDES.length]![0];
    void tick().then(() => box?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  }

  function everythingElse(): void {
    onclose();
    // after this panel is gone, so the view's own panel isn't under it
    setTimeout(() => openOwnPanel(side === '3d' ? THREED_OWN_BUTTON : TWOD_OWN_BUTTON));
  }
</script>

<svelte:window {onkeydown} />

<div class="settings" role="dialog" aria-label="Settings" id="nibify-settings-panel" bind:this={box}>
  <div class="head">
    <h3>Tune the room</h3>
    <button class="ib" type="button" onclick={onclose} aria-label="Close"><Icon name="x" size={18} /></button>
  </div>
  <div class="sides" role="tablist" aria-label="Sides" style="--at: {SIDES.findIndex(([s]) => s === side)}">
    {#each SIDES as [s, name, letter] (s)}
      <button
        type="button"
        role="tab"
        id="nib-side-{s}"
        aria-controls="nib-sidepanel"
        aria-selected={side === s}
        tabindex={side === s ? 0 : -1}
        onclick={() => (side = s)}
        onkeydown={onTabKey}><span class="letter" aria-hidden="true">{letter}</span>{name}</button
      >
    {/each}
    <span class="needle" aria-hidden="true"></span>
  </div>

  <div class="lite">
    <Switch label="Lite mode" hint="For a slow computer: no blur except in full screen, and albums open straight to Spotify’s own page, filling the view. 3D has its own switch." on={settings.lite} onflip={setLite} />
  </div>

  <div class="body" role="tabpanel" id="nib-sidepanel" aria-labelledby="nib-side-{side}">
    {#key side}
      <div class="groove">
        {#if side === 'room'}
          <RoomTab />
        {:else if side === 'player'}
          <PlayerTab />
        {:else if side === 'record'}
          <section>
            <h4>Look</h4>
            <RecordLook cover={untrack(() => spotify.nowPlaying().track?.coverUrl ?? null)} />
          </section>
        {:else if side === 'library'}
          <LibraryTab />
        {:else if side === '2d'}
          {#each HEADINGS as [h, title] (h)}
            {#if has2D(h)}
              <section>
                <h4>{title}</h4>
                {#if h === 'look'}
                  <div class="field">
                    <span class="lbl" id="nib-per-row">To a row</span>
                    <div class="range">
                      <button type="button" class="auto" aria-pressed={settings.perRow === 0} onclick={() => setPerRow(0)}>Auto</button>
                      <input
                        type="range"
                        aria-label="Covers per row"
                        min={PER_ROW.min}
                        max={PER_ROW.max}
                        step="1"
                        value={settings.perRow || 6}
                        class:off={settings.perRow === 0}
                        oninput={(e) => setPerRow(Number(e.currentTarget.value))}
                      />
                      <span class="val">{settings.perRow ? `${settings.perRow} to a row` : 'As many as fit'}</span>
                    </div>
                  </div>
                  <Chips label="Names" options={NAMES} value={settings.labels} onpick={(v: Labels) => setLabels(v)} />
                {:else if h === 'behaviour'}
                  <Chips label="An album opens" options={OPENS} value={settings.albumOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v)} hint={settings.albumOpens === 'pull' && settings.fillView ? OPENS_FILLED : OPENS_SAID[settings.albumOpens]}>
                    {#snippet extra()}
                      {#if settings.albumOpens === 'pull'}
                        <button type="button" class="auto fill" aria-pressed={settings.fillView} onclick={() => setFillView(!settings.fillView)}>Fill the view</button>
                      {/if}
                    {/snippet}
                  </Chips>
                {/if}
                {#each TWOD_GROUPS[h] as o (o.key)}
                  <div class="row">
                    <span class="txt"><span class="lbl">{o.label}</span>{#if o.hint}<small>{o.hint}</small>{/if}</span>
                    <button type="button" role="switch" class="sw" aria-checked={!!twoD[o.key]} aria-label={o.label} onclick={() => flip2D(o.key)}><span></span></button>
                  </div>
                {/each}
              </section>
            {/if}
          {/each}
          <button type="button" class="more" onclick={everythingElse}>Everything else in the 2D view <small>stats import, language…</small></button>
        {:else}
          {#each HEADINGS as [h, title] (h)}
            {#if THREED_GROUPS[h].length}
              <section>
                <h4>{title}</h4>
                {#each THREED_GROUPS[h] as o (o.key)}
                  {#if o.key === 'quality'}
                    <div class="row stacked">
                      <span class="txt"><span class="lbl">{o.label}</span><small>{o.hint}</small></span>
                      <div class="chips" role="radiogroup" aria-label={o.label}>
                        {#each QUALITIES as [v, name] (v)}
                          <button type="button" role="radio" aria-checked={quality === v} onclick={() => (quality = setQuality(v))}>{name}</button>
                        {/each}
                      </div>
                    </div>
                  {:else if o.key === 'wall'}
                    <div class="row stacked">
                      <span class="lbl">{o.label}</span>
                      <div class="walls" role="radiogroup" aria-label="Wall">
                        <button type="button" role="radio" class="wall own" aria-checked={!threeD.wall} aria-label="The look's own wall" title="The look's own" onclick={() => pick3D('wall', '')}></button>
                        {#each WALLS as c (c)}
                          <button type="button" role="radio" class="wall" aria-checked={threeD.wall === c} aria-label="Wall {c}" title={c} style="--c: {c}" onclick={() => pick3D('wall', c)}></button>
                        {/each}
                      </div>
                    </div>
                  {:else if 'options' in o}
                    <div class="row stacked">
                      <span class="txt"><span class="lbl">{o.label}</span>{#if o.hint}<small>{o.hint}</small>{/if}</span>
                      <div class="chips" role="radiogroup" aria-label={o.label}>
                        {#each o.options as [v, name] (v)}
                          <button type="button" role="radio" aria-checked={threeD[o.key] === v} onclick={() => pick3D(o.key, v)}>{name}</button>
                        {/each}
                      </div>
                    </div>
                  {:else}
                    <div class="row">
                      <span class="txt"><span class="lbl">{o.label}</span>{#if 'hint' in o && o.hint}<small>{o.hint}</small>{/if}</span>
                      <button type="button" role="switch" class="sw" aria-checked={!!threeD[o.key]} aria-label={o.label} onclick={() => pick3D(o.key, !threeD[o.key])}><span></span></button>
                    </div>
                  {/if}
                {/each}
              </section>
            {/if}
          {/each}
          <button type="button" class="more" onclick={everythingElse}>Everything else on the shelf <small>language, diagnostics…</small></button>
        {/if}
      </div>
    {/key}
  </div>
</div>

<style>
  /* the back of a sleeve: the room's panel colour, a brass needle under the side that's playing */
  .settings {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--nib-panel);
    color: var(--nib-ink);
    font: 14px 'Manrope', sans-serif;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 6px;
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

  .sides {
    --at: 0;
    position: relative;
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    margin: 8px 20px 0;
    border-bottom: 1px solid var(--nib-line);
  }
  .sides button {
    border: 0;
    background: none;
    color: var(--nib-muted);
    padding: 10px 0 12px;
    font: 600 14px 'Manrope', sans-serif;
    cursor: pointer;
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 6px;
  }
  .sides button[aria-selected='true'] {
    color: var(--nib-ink);
  }
  .letter {
    font: italic 500 12px 'Fraunces', serif;
    opacity: 0.7;
  }
  .needle {
    position: absolute;
    left: 0;
    bottom: -2px;
    width: calc(100% / 6);
    height: 3px;
    border-radius: 3px;
    background: var(--nib-brass);
    transform: translateX(calc(var(--at) * 100%));
    transition: transform 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
  }

  /* Lite mode, under the sides on every one: a band of its own */
  .lite {
    margin: 0 20px;
    padding: 12px 0;
    border-bottom: 1px solid var(--nib-line);
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 16px 20px 24px;
  }
  .groove {
    display: flex;
    flex-direction: column;
    gap: 0;
    animation: drop 0.3s ease-out;
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  /* each section a band of its own, under a small heading, a hairline between */
  .groove :global(section) {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px 0;
    border-top: 1px solid var(--nib-line);
  }
  .groove :global(section:first-child) {
    border-top: 0;
    padding-top: 4px;
  }
  .groove :global(h4) {
    margin: 0;
    color: var(--nib-muted);
    font: 700 11px 'Manrope', sans-serif;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .range {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .range input {
    flex: 1;
    min-width: 0;
    accent-color: var(--nib-brass);
  }
  .range input.off {
    opacity: 0.45;
  }
  .val {
    min-width: 92px;
    color: var(--nib-muted);
    font-size: 12.5px;
    text-align: right;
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
  .auto[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .row.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .lbl {
    font-weight: 600;
  }
  small {
    color: var(--nib-muted);
    font-size: 12.5px;
    line-height: 1.35;
  }

  /* a switch: a little record that slides over and lights up brass */
  .sw {
    flex: none;
    position: relative;
    width: 42px;
    height: 24px;
    border-radius: 999px;
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    padding: 0;
    cursor: pointer;
  }
  .sw span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: radial-gradient(circle, var(--nib-panel) 0 22%, var(--nib-muted) 24% 100%);
    transition:
      transform 0.25s ease,
      background 0.25s;
  }
  .sw[aria-checked='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 30%, transparent);
  }
  .sw[aria-checked='true'] span {
    transform: translateX(18px) rotate(180deg);
    background: radial-gradient(circle, var(--nib-panel) 0 22%, var(--nib-brass) 24% 100%);
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chips button {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 13px;
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .chips button[aria-checked='true'] {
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

  .more {
    align-self: flex-start;
    margin-top: 4px;
    border: 1px dashed var(--nib-line);
    background: none;
    color: var(--nib-ink);
    border-radius: 12px;
    padding: 10px 14px;
    font: 600 13px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .more:hover {
    background: var(--nib-glass);
  }

  @media (prefers-reduced-motion: reduce) {
    .groove {
      animation: none;
    }
    .needle,
    .sw span {
      transition: none;
    }
  }
</style>
