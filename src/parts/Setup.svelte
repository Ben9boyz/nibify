<!--
  nibify's setup, the first time it starts (lib/setup.svelte.ts): five steps, each a few choices from Settings with the same
  parts, so it's known what can be changed and where. Every choice shows at once, on this very panel and the window behind it;
  Skip, Esc or Done closes it, keeping what was picked.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { keepInside } from '../lib/focus';
  import { closeSetup, setup } from '../lib/setup.svelte';
  import { ALBUM_OPENS, ALBUM_OPENS_SAID, setAlbumOpens, setLabels, setLibrary, setRecordPeeks, settings, type AlbumOpens, type Labels } from '../lib/settings.svelte';
  import type { IconName } from '../lib/icons';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Chips from './Chips.svelte';
  import Icon from './Icon.svelte';
  import LookCards from './LookCards.svelte';
  import PlayerTab from './PlayerTab.svelte';
  import RecordLook from './RecordLook.svelte';
  import SettingCards from './SettingCards.svelte';
  import Switch from './Switch.svelte';
  import TurntablePreview from './TurntablePreview.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  const STEPS = [
    ['Colours', 'Pick your colours', 'The whole window changes as you pick.'],
    ['Home', 'Your records on Home', 'How your playlists and albums look, and how they open.'],
    ['Turntable', 'Build your turntable', 'It’s in the panel on the right, and in full screen.'],
    ['Player', 'Where the music plays', 'The controls, and how you like to listen.'],
    ['Ready', 'That’s it', 'A few things worth knowing.'],
  ] as const;
  const NAMES = [
    ['under', 'Under the cover'],
    ['hover', 'On hover'],
  ] as const;
  const mac = /mac/i.test(navigator.platform);
  const TIPS: [IconName, string, string][] = [
    ['tune', 'Change your mind', 'All of this, and more, is in Settings: the button beside your profile picture.'],
    ['pin', 'Pin what you love', 'Drag a cover up to the top of Home.'],
    ['plus', 'Add to a playlist', 'Drag a song onto the playlist’s cover.'],
    ['expand', 'See the turntable big', 'Press the cover of what’s playing.'],
    ['search', 'Find it fast', `${mac ? '⌘' : 'Ctrl'} F searches your playlists and albums on Home.`],
  ];

  let at = $state(0);
  let box = $state<HTMLElement>();
  let body = $state<HTMLElement>();
  let cover = $state<string | null>(null);
  $effect(() => {
    if (!setup.open) return;
    at = 0;
    cover = spotify.nowPlaying().track?.coverUrl ?? null;
    const off = spotify.onSongChange(() => (cover = spotify.nowPlaying().track?.coverUrl ?? null));
    const before = document.activeElement;
    void tick().then(() => box?.querySelector<HTMLElement>('.foot .next')?.focus());
    return () => {
      off();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  });
  $effect(() => (box ? keepInside(box) : undefined));

  const go = (to: number) => {
    if (to >= STEPS.length) return closeSetup();
    at = Math.max(0, to);
    body?.scrollTo?.({ top: 0 });
  };
  function onkeydown(e: KeyboardEvent): void {
    if (!setup.open || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    closeSetup();
  }
</script>

<svelte:window onkeydowncapture={onkeydown} />

{#if setup.open}
  {@const [, title, said] = STEPS[at]!}
  <div class="modal">
    <div class="setup" role="dialog" aria-modal="true" aria-label="Set nibify up" bind:this={box}>
      <div class="steps" role="group" aria-label="Steps">
        {#each STEPS as [name], i (name)}
          <button type="button" class:past={i < at} aria-current={i === at ? 'step' : undefined} onclick={() => go(i)}><i aria-hidden="true"></i>{name}</button>
        {/each}
      </div>
      {#key at}
        <div class="head" aria-live="polite">
          {#if at === 0}<span class="hello">Welcome to nibify</span>{/if}
          <h3>{title}</h3>
          <p>{said}</p>
        </div>
      {/key}
      <div class="body" bind:this={body}>
        {#key at}
          <SettingCards>
            {#if at === 0}
              <LookCards {cover} custom={false} />
            {:else if at === 1}
              <section>
                <h4>Albums and playlists</h4>
                <Chips label="An album opens" options={ALBUM_OPENS} value={settings.albumOpens} onpick={(v: AlbumOpens) => setAlbumOpens(v)} hint={ALBUM_OPENS_SAID[settings.albumOpens]}>
                  {#snippet before(v: AlbumOpens)}
                    <svg class="sketch" viewBox="0 0 120 76" aria-hidden="true">
                      {#if v === 'drop'}
                        {#each [8, 36, 64, 92] as x, i (x)}<rect {x} y="6" width="20" height="20" rx="2.5" class:lit={i === 1} />{/each}
                        <path d="M46 28.5l4 4.5h-8z" class="sheet" /><rect x="8" y="32.5" width="104" height="37" rx="4" class="sheet" />
                        <rect x="14" y="38.5" width="25" height="25" rx="2.5" class="lit" />
                        {#each [40, 47, 54, 61] as y (y)}<rect x="47" {y} width="57" height="2.6" rx="1.3" class="line" />{/each}
                      {:else if v === 'sleeve'}
                        <rect x="8" y="6" width="104" height="64" rx="4" class="sheet" /><rect x="14" y="13" width="50" height="50" rx="3" class="lit" /><circle cx="39" cy="38" r="9" class="hole" />
                        {#each [18, 27, 36, 45, 54] as y (y)}<rect x="71" {y} width="35" height="2.6" rx="1.3" class="line" />{/each}
                      {:else}
                        <rect x="8" y="6" width="104" height="64" rx="4" class="sheet" /><rect x="14" y="12" width="18" height="18" rx="2.5" class="lit" /><rect x="37" y="18" width="44" height="6" rx="2" class="line" />
                        {#each [38, 46, 54, 62] as y (y)}<rect x="14" {y} width="92" height="2.6" rx="1.3" class="line" />{/each}
                      {/if}
                    </svg>
                  {/snippet}
                </Chips>
                <Chips label="Names" options={NAMES} value={settings.labels} onpick={(v: Labels) => setLabels(v)} />
                {#if settings.albumOpens !== 'pull'}
                  <Switch label="Record peeking out" hint="The record looks out of the open cover." on={settings.recordPeeks} onflip={() => setRecordPeeks(!settings.recordPeeks)} />
                {/if}
                <Switch label="Library on the left" on={settings.library} onflip={setLibrary} />
              </section>
            {:else if at === 2}
              <TurntablePreview {spotify} />
              <RecordLook {cover} previewed brief />
            {:else if at === 3}
              <PlayerTab />
            {:else}
              <ul>
                {#each TIPS as [icon, what, how] (what)}
                  <li><span class="ico"><Icon name={icon} size={20} /></span><span><b>{what}</b>{how}</span></li>
                {/each}
              </ul>
            {/if}
          </SettingCards>
        {/key}
      </div>
      <div class="foot">
        {#if at < STEPS.length - 1}<button type="button" class="skip" onclick={closeSetup}>Skip</button>{/if}
        <span class="gap"></span>
        {#if at > 0}<button type="button" class="btn" onclick={() => go(at - 1)}>Back</button>{/if}
        <button type="button" class="btn next" onclick={() => go(at + 1)}>{at === STEPS.length - 1 ? 'Start listening' : 'Next'}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal {
    position: fixed;
    inset: 0;
    z-index: 9400;
    display: grid;
    place-items: center;
    padding: 24px;
    /* fixed colour: a light dim, so the window behind is seen to change */
    background: rgba(5, 4, 3, 0.3);
    animation: dim 0.3s ease;
  }
  .setup {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: min(960px, 100%);
    height: min(820px, 100%);
    border-radius: 24px;
    overflow: hidden;
    background: var(--nib-texture, none), var(--nib-panel);
    color: var(--nib-ink);
    font: 16px/1.4 'Manrope', sans-serif;
    --set-said: color-mix(in srgb, var(--nib-ink) 80%, transparent);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 40px 90px -20px rgba(0, 0, 0, 0.7);
    animation: pop 0.5s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes dim {
    from {
      opacity: 0;
    }
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(20px) scale(0.98);
    }
  }
  @keyframes come {
    from {
      opacity: 0;
      transform: translateX(10px);
    }
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  /* the steps, as an album's songs in its progress bar */
  .steps {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 26px 32px 0;
  }
  .steps button {
    display: grid;
    gap: 8px;
    padding: 0;
    color: var(--set-said);
    font-weight: 600;
    font-size: 14px;
    text-align: left;
    border-radius: 4px;
  }
  .steps button[aria-current] {
    color: var(--nib-ink);
  }
  .steps i {
    height: 4px;
    border-radius: 2px;
    overflow: hidden;
    background: var(--nib-glass2);
  }
  .steps i::after {
    content: '';
    display: block;
    height: 100%;
    background: var(--nib-brass);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 0.45s cubic-bezier(0.3, 0, 0.2, 1);
  }
  .steps .past i::after,
  .steps [aria-current] i::after {
    transform: none;
  }
  .head {
    padding: 26px 32px 20px;
    animation: come 0.35s ease-out;
  }
  h3 {
    margin: 0;
    font: 500 34px/1.1 'Fraunces', serif;
    letter-spacing: -0.015em;
    text-wrap: balance;
  }
  .hello {
    display: block;
    margin-bottom: 6px;
    color: var(--nib-brass);
    font: italic 500 20px/1.2 'Fraunces', serif;
  }
  .head p {
    margin: 8px 0 0;
    color: var(--set-said);
  }
  .body {
    flex: 1;
    min-height: 0;
    padding: 0 32px 28px;
    overflow: auto;
    --swatch: 148px;
    container: setting / inline-size;
    scrollbar-width: thin;
    scrollbar-color: var(--nib-glass2) transparent;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 32px;
    border-top: 1px solid var(--nib-line);
  }
  .gap {
    flex: 1;
  }
  .btn,
  .skip {
    min-height: 44px;
    padding: 0 22px;
    border-radius: 999px;
    font-weight: 700;
  }
  .btn {
    background: var(--nib-glass);
  }
  .btn:hover {
    background: var(--nib-glass2);
  }
  .skip {
    margin-left: -22px;
    color: var(--set-said);
  }
  .skip:hover {
    color: var(--nib-ink);
  }
  .btn.next {
    min-width: 120px;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .btn.next:hover {
    background: color-mix(in srgb, var(--nib-brass) 88%, var(--nib-ink));
  }
  .sketch {
    width: min(150px, 100%);
    fill: color-mix(in srgb, var(--nib-ink) 16%, transparent);
  }
  .sketch .sheet {
    fill: color-mix(in srgb, var(--nib-ink) 11%, transparent);
  }
  .sketch .lit {
    fill: var(--nib-brass);
  }
  .sketch .line {
    fill: color-mix(in srgb, var(--nib-ink) 42%, transparent);
  }
  .sketch .hole {
    fill: color-mix(in srgb, var(--nib-panel) 45%, transparent);
  }
  ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 14px 0;
    border-bottom: 1px solid var(--nib-line);
  }
  li:last-child {
    border: 0;
  }
  li b {
    display: block;
    font: 500 20px/1.3 'Fraunces', serif;
  }
  li > span:last-child {
    color: var(--set-said);
  }
  li b {
    color: var(--nib-ink);
  }
  .ico {
    flex: none;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
    color: var(--nib-brass);
  }
  @media (max-height: 640px) {
    .modal {
      padding: 8px;
    }
    .steps {
      padding-top: 18px;
    }
    .head {
      padding: 16px 32px 12px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .modal,
    .setup,
    .head {
      animation: none;
    }
    .steps i::after {
      transition: none;
    }
  }
</style>
