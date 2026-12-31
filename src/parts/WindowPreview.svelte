<!--
  The whole window as it's set, small, beside the choices in Settings: each thing that's changed there changes here as it's
  pressed (the owner's ask). It's clear, so the room behind it is the room itself, moving if it moves; its parts are made of
  what the theme says the window's are (skins.css's tokens). The page in it is HomePreview; the panel on the right shows by
  turns a song with a video and one without. A picture: nothing in it plays.
-->
<script lang="ts">
  import { homePath } from '../home';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Deck from './Deck.svelte';
  import HomePreview from './HomePreview.svelte';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, near = '', plays = false }: { spotify: SpotifyAdapter; /** the part it goes up close to */ near?: '' | 'panel'; /** play counts on the covers */ plays?: boolean } = $props();

  /** it's drawn at this size, then made as large as there's room for */
  const [W, H] = [1280, 800];
  /** how long a song with a video is shown, and one without */
  const TURN_MS = 5000;
  const BLANK: Track = { uri: '', name: 'Nothing playing', artists: [{ uri: '', name: 'nibify' }], album: { uri: 'nibify:blank', name: 'Nothing playing' }, durationMs: 0, coverUrl: null };

  let [w, h] = $state([0, 0]);
  const size = $derived(w && h ? Math.min(w / W, h / H) : 0.5);

  let track = $state.raw<Track>(BLANK);
  $effect(() => {
    track = spotify.nowPlaying().track ?? BLANK;
    return spotify.onSongChange((n) => (track = n.track ?? BLANK));
  });

  const theirs = $derived(homePath() === '/');
  const lib = $derived(settings.library || theirs);

  // (a video as soon as videos are turned on)
  let video = $state(true);
  let deckWas = settings.panelTurntable;
  $effect(() => {
    const deck = settings.panelTurntable;
    // (the turntable turned on or off: a song without a video, to see it by)
    video = deck === deckWas;
    deckWas = deck;
    if (!settings.canvasVideo) return;
    let t: ReturnType<typeof setTimeout>;
    const turn = () => (t = setTimeout(() => ((video = !video), turn()), TURN_MS));
    turn();
    return () => clearTimeout(t);
  });
  // (up close: the panel; the bar under it when it's the lock that's changed, and its left end for the record there)
  let foot = $state<'' | 'right' | 'left'>('');
  let modeWas = settings.startMode;
  let recordWas = settings.barRecord;
  $effect(() => {
    void [settings.canvasVideo, settings.panelTurntable];
    const [mode, record] = [settings.startMode, settings.barRecord];
    foot = record !== recordWas ? 'left' : mode !== modeWas ? 'right' : '';
    [modeWas, recordWas] = [mode, record];
  });
  const film = $derived(settings.canvasVideo && video);
</script>

<div class="stage" bind:clientWidth={w} bind:clientHeight={h} role="group" aria-label="Preview">
  <div class="fit" style:width="{W * size}px" style:height="{H * size}px">
    <div class="win" class:lib={lib && (theirs || !settings.libraryDynamic)} class:near={near === 'panel'} class:foot class:left={foot === 'left'} style:--size={size}>
      <div class="top">
        <i class="round"><Icon name="cdic" size={18} /></i>
        <span class="mid"><i class="round on"><Icon name="house" size={18} /></i><span class="find"><Icon name="search" size={16} />What do you want to play?</span></span>
        <i class="round"><Icon name="tune" size={18} /></i><i class="round me"></i>
      </div>
      {#if lib}
        <div class="library card" class:slides={!theirs && settings.libraryDynamic}>
          <b>{theirs ? 'Your Library' : 'Playlists'}</b>
          {#if !theirs && settings.folders}<span class="line"><i class="thumb folder"><Icon name="crate" size={18} /></i><i class="word"></i></span>{/if}
          {#each { length: 9 }, i (i)}<span class="line"><i class="thumb"></i><i class="word" style:width="{[88, 62, 74, 50, 80][i % 5]}%"></i></span>{/each}
        </div>
      {/if}
      <div class="page"><HomePreview {spotify} big {plays} /></div>
      <div class="side card">
        {#key film}
          <div class="show" class:film>
            {#if film}
              <span class="video"><Cover src={track.coverUrl} title={track.album.name} class="art" /></span><em>A song with a video</em>
            {:else if settings.panelTurntable}
              <Deck {track} paused={false} needle={0.3} record="preview" size="lp" gaps="" />
            {:else}
              <span class="flat"><Cover src={track.coverUrl} title={track.album.name} class="art" /></span>
            {/if}
          </div>
        {/key}
        <strong>{track.name}</strong><small>{track.artists[0]?.name}</small>
        <div class="words"><b>Lyrics</b>{#each [84, 62, 90, 48] as n (n)}<i class="word" style:width="{n}%"></i>{/each}</div>
      </div>
      <div class="bar card">
        <span class="now">{#if settings.barRecord}<span class="mini up"><Sleeve image={track.coverUrl} title={track.album.name} record out={0.45} spinning press={settings.press} labelStyle={settings.labelStyle} label="" /></span>{:else}<span class="mini"><Cover src={track.coverUrl} title={track.album.name} class="art" /></span>{/if}<span><strong>{track.name}</strong><small>{track.artists[0]?.name}</small></span></span>
        <span class="centre">
          <span class="keys"><Icon name="shuffle" size={15} /><Icon name="prev" size={15} /><i class="play"><Icon name="play" size={15} /></i><Icon name="next" size={15} /><Icon name="order" size={15} /></span>
          <i class="groove"><i></i></i>
        </span>
        <span class="right">{#if settings.startMode === 'intentional'}<i class="lock"><Icon name="lock" size={15} /></i>{/if}<Icon name="vol" size={15} /><i class="vol"><i></i></i></span>
      </div>
    </div>
  </div>
</div>

<style>
  .stage {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
  }
  .fit {
    position: relative;
    overflow: hidden;
    border-radius: 14px;
    box-shadow:
      0 0 0 1px var(--nib-line),
      0 30px 70px -20px color-mix(in srgb, var(--nib-shadow) 70%, transparent);
  }
  .win {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    grid-template: 44px minmax(0, 1fr) 72px / minmax(0, 1fr) 264px;
    gap: 8px;
    width: 1280px;
    height: 800px;
    padding: 8px;
    box-sizing: border-box;
    transform: scale(var(--size));
    transform-origin: 0 0;
    transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
    color: var(--nib-ink);
    font: 13px/1.4 'Manrope', sans-serif;
  }
  .win.lib {
    grid-template-columns: 184px minmax(0, 1fr) 264px;
  }
  /* (up close to the panel on the right, down to the bar under it) */
  .win.near {
    transform: translate(calc(-1280px * 0.75 * var(--size)), calc(-800px * 0.12 * var(--size))) scale(calc(var(--size) * 1.75));
  }
  .win.near.foot {
    transform: translate(calc(-1280px * 0.75 * var(--size)), calc(-800px * 0.75 * var(--size))) scale(calc(var(--size) * 1.75));
  }
  .win.near.left {
    transform: translate(0, calc(-800px * 0.75 * var(--size))) scale(calc(var(--size) * 1.75));
  }
  .win :global(*) {
    box-sizing: border-box;
  }
  .card {
    border-radius: var(--sk-panel-r, 16px);
    corner-shape: var(--sk-panel-c, round);
    background: var(--sk-panel, var(--nib-card));
    box-shadow: var(--sk-panel-edge, inset 0 0 0 1px var(--nib-line));
  }
  :global(:root[data-nib-look='glass']) .card {
    /* fixed colour: the light on a pane's rim */
    background: linear-gradient(165deg, color-mix(in srgb, var(--nib-ink) 18%, transparent), transparent 40%), color-mix(in srgb, var(--nib-room) 34%, transparent);
    box-shadow:
      inset 1.5px 1.5px 1px -0.5px rgba(255, 255, 255, 0.6),
      inset -1px -1px 1px rgba(255, 255, 255, 0.25);
  }
  .top {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 6px;
  }
  .mid {
    display: flex;
    gap: 8px;
    margin: 0 auto;
  }
  .round {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: var(--sk-btn, var(--nib-glass));
    box-shadow: var(--sk-btn-edge, none);
  }
  .round.on {
    background: var(--sk-btn-on, var(--nib-glass2));
    color: var(--sk-btn-ink, var(--nib-ink));
  }
  .me {
    background: var(--nib-brass);
  }
  .find {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 380px;
    height: 40px;
    padding: 0 16px;
    border-radius: var(--sk-slab-r, 999px);
    corner-shape: var(--sk-slab-c, round);
    background: var(--sk-slab, var(--nib-glass));
    box-shadow: var(--sk-slab-edge, none);
    color: var(--nib-muted);
  }
  .library {
    display: flex;
    flex-direction: column;
    gap: 11px;
    min-width: 0;
    padding: 14px;
    overflow: hidden;
    animation: in 0.4s ease;
  }
  .library b {
    font-size: 14px;
  }
  /* (it slides out of the way: seen out for a moment, and again under the pointer) */
  .slides {
    position: absolute;
    z-index: 4;
    top: 60px;
    bottom: 88px;
    left: 8px;
    width: 184px;
    background: var(--nib-panel);
    translate: -104% 0;
    transition: translate 0.35s ease;
    animation: peek 2.4s ease;
  }
  .fit:hover .slides {
    translate: 0 0;
  }
  @keyframes peek {
    0%,
    60% {
      translate: 0 0;
    }
  }
  .line {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }
  .thumb {
    display: grid;
    place-items: center;
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 5px;
    background: color-mix(in srgb, var(--nib-ink) 16%, transparent);
  }
  .word {
    display: block;
    width: 70%;
    height: 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--nib-ink) 24%, transparent);
  }
  .page {
    position: relative;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .side {
    min-width: 0;
    padding: 14px;
    overflow: hidden;
  }
  .show {
    position: relative;
    display: grid;
    align-content: center;
    height: 190px;
    margin-bottom: 14px;
    animation: in 0.6s ease;
  }
  .show.film {
    height: 330px;
    margin: -14px -14px 14px;
    overflow: hidden;
    border-radius: inherit;
    -webkit-mask-image: linear-gradient(var(--nib-ink) 72%, transparent);
    mask-image: linear-gradient(var(--nib-ink) 72%, transparent);
  }
  .video {
    position: absolute;
    inset: -20%;
    animation: drift 9s ease-in-out infinite alternate;
  }
  .show em {
    position: absolute;
    top: 14px;
    left: 14px;
    padding: 4px 11px;
    border-radius: 99px;
    /* fixed colour: on a video, whatever is in it */
    background: rgba(0, 0, 0, 0.5);
    color: #fff;
    font: 600 11.5px 'Manrope', sans-serif;
  }
  @keyframes drift {
    from {
      transform: scale(1.15) translate(-4%, -3%) rotate(-3deg);
    }
    to {
      transform: scale(1.4) translate(5%, 4%) rotate(4deg);
    }
  }
  .flat {
    display: block;
    width: 178px;
    aspect-ratio: 1;
    margin: 0 auto;
    border-radius: var(--sk-cover-r, 8px);
    overflow: hidden;
  }
  /* (how it's laid out is its own: with no picture, its letter stands in the middle) */
  .win :global(.art) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  strong,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .side strong {
    font: var(--sk-weight, 500) 20px/1.25 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: var(--sk-track, 0);
  }
  small {
    color: var(--nib-muted);
  }
  .words {
    display: grid;
    gap: 13px;
    margin-top: 18px;
    padding: 14px;
    border-radius: var(--sk-row-r, 12px);
    background: var(--nib-glass);
  }
  .bar {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 460px 1fr;
    align-items: center;
    padding: 0 16px 0 10px;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .now > span:last-child {
    min-width: 0;
  }
  .now strong {
    font: var(--sk-weight, 500) 15px/1.3 var(--sk-bar-name, var(--nib-display, 'Fraunces')), serif;
  }
  .mini {
    flex: none;
    width: 52px;
    height: 52px;
    border-radius: 6px;
    overflow: hidden;
  }
  .mini.up {
    align-self: end;
    width: 64px;
    height: 64px;
    margin-right: 34px;
    overflow: visible;
  }
  .centre {
    display: grid;
    justify-items: center;
    gap: 7px;
  }
  .keys {
    display: flex;
    align-items: center;
    gap: 17px;
    height: 36px;
    padding: 0 16px;
    border-radius: var(--sk-slab-r, 999px);
    corner-shape: var(--sk-slab-c, round);
    background: var(--sk-slab, var(--nib-glass));
    box-shadow: var(--sk-slab-edge, none);
  }
  .play {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-knob));
    color: var(--sk-play-ink, var(--nib-on-knob));
    box-shadow: var(--sk-play-edge, 0 0 0 1px var(--nib-knob-rim));
  }
  .groove {
    width: 100%;
    height: var(--sk-h, 4px);
    border-radius: var(--sk-h-r, 99px);
    mask: var(--sk-cut, none);
    background: var(--sk-groove, color-mix(in srgb, var(--nib-ink) 16%, transparent));
  }
  .groove > i {
    display: block;
    width: 38%;
    height: 100%;
    border-radius: inherit;
    background: var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)));
  }
  .right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
  }
  .lock {
    display: grid;
    color: var(--nib-brass);
    animation: in 0.4s ease;
  }
  .vol {
    position: relative;
    width: 96px;
    height: calc(var(--sk-vol-h, 6) * 1px);
    border-radius: 99px;
    background:
      var(--sk-vol-fill, var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)))) 0 0 / 56% 100% no-repeat,
      var(--sk-vol-groove, color-mix(in srgb, var(--nib-ink) 13%, transparent));
  }
  .vol > i {
    position: absolute;
    left: 56%;
    top: 50%;
    width: calc(var(--sk-knob-w, 10) * 1px);
    height: calc(var(--sk-knob-h, 20) * 1px);
    translate: -50% -50%;
    border-radius: var(--sk-knob-r, 4px);
    background: var(--sk-knob, var(--sk-play, var(--nib-knob)));
    box-shadow: var(--sk-knob-edge, 0 0 0 1px color-mix(in srgb, var(--nib-ink) 42%, transparent));
    clip-path: var(--sk-knob-cut, none);
  }
  @keyframes in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .win,
    .slides {
      transition: none;
    }
    .video,
    .library,
    .show {
      animation: none;
    }
  }
</style>
