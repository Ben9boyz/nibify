<!--
  About the artist, as Spotify's Now playing panel has it: the artist's picture with the card's name over it, then
  their name (opens their page), monthly listeners and a few lines of their story. The picture, or Show more, opens
  their whole About as Spotify's pop-up does (AboutArtist.svelte). Nothing at all when Spotify says nothing.
-->
<script lang="ts">
  import { patiently, type Patient } from '../lib/patient';
  import type { ArtistInfo, SpotifyAdapter } from '../spotify/adapter';
  import AboutArtist from './AboutArtist.svelte';

  let { spotify, uri, onopen }: { spotify: SpotifyAdapter; uri: string; onopen: (uri: string, from?: Element) => void } = $props();

  const known = new Map<string, ArtistInfo>();
  const MOST = 30;
  let info = $state.raw<ArtistInfo | null>(null);
  let popped = $state(false);
  let reading: Patient | undefined;

  $effect(() => {
    const u = uri;
    popped = false;
    const read = known.get(u);
    if (read) return void (info = read);
    // (nothing said counts as not come: asked for a few times more, quietly)
    reading = patiently(() => spotify.artist(u).then((a) => a ?? Promise.reject(new Error('nothing about them'))), {
      got: (a) => {
        known.set(u, (info = a));
        if (known.size > MOST) known.delete(known.keys().next().value!);
      },
      failed: () => {},
    });
    return reading.stop;
  });
  const again = () => info?.uri !== uri && reading?.again();

  /** Spotify's story comes with its own links in it: read as plain text */
  const plain = (html: string): string => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
  const bio = $derived(info ? plain(info.bio) : '');
</script>

<svelte:window ononline={again} />

{#if info && info.uri === uri}
  <section class="card about" aria-label="About the artist">
    <button class="pic" type="button" aria-label={`More about ${info.name}`} style:background-image={info.imageUrl ? `url("${info.imageUrl}")` : undefined} onclick={() => (popped = true)}>
      <h3>About the artist</h3>
    </button>
    <div class="txt">
      <button class="name link" type="button" onclick={(e) => onopen(info!.uri, e.currentTarget)}>{info.name}</button>
      {#if info.monthlyListeners != null}<p class="ml">{info.monthlyListeners.toLocaleString('en-US')} monthly listeners</p>{/if}
      {#if bio}
        <p class="bio">{bio}</p>
        {#if bio.length > 160}<button class="qlink" type="button" onclick={() => (popped = true)}>Show more</button>{/if}
      {/if}
    </div>
  </section>
  {#if popped}<AboutArtist {info} {bio} onclose={() => (popped = false)} onopen={(u) => ((popped = false), onopen(u))} />{/if}
{/if}

<style>
  .card {
    border-radius: var(--sk-row-r, 14px);
    overflow: hidden;
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
  }
  .pic {
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    aspect-ratio: 4 / 3;
    background: var(--nib-glass) center / cover no-repeat;
    cursor: pointer;
    text-align: left;
  }
  /* the card's name over the picture, on a soft shade so it reads on any photo */
  .pic h3 {
    position: absolute;
    inset: 0 0 auto;
    margin: 0;
    padding: 14px 16px 30px;
    font: var(--sk-weight, 500) 17px var(--nib-display, 'Fraunces'), serif;
    color: var(--nib-ink);
    background: linear-gradient(color-mix(in srgb, var(--nib-room, var(--nib-bg)) 80%, transparent), transparent);
  }
  .txt {
    padding: 12px 16px 16px;
  }
  .name {
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 600 16px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .ml {
    margin: 2px 0 8px;
    color: var(--nib-muted);
    font-size: 13px;
  }
  .bio {
    margin: 0;
    color: var(--nib-muted);
    font-size: 14px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .qlink {
    margin-top: 4px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 700 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
</style>
