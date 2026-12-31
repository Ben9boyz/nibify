<!--
  Settings → Themes, a theme of your own: each part of it from any of the ready-made ones, and turned by hand after
  (lib/design.ts what one is, lib/own.svelte.ts its changes). The window itself is the preview: whatever's picked is there at
  once, kept at once, and can be taken back.
-->
<script lang="ts">
  import { blendCss } from '../lib/blend';
  import { DIALS, TEXTURES, type Behind, type Colours, type Design, type Dial as DialName, type From, type PaintedPart, type Part } from '../lib/design';
  import { coverTone } from '../lib/coverColours';
  import type { Blur } from '../lib/grade';
  import { groundFor, type CoverTone, type Ground } from '../lib/ground';
  import { askLetters } from '../lib/lettering';
  import { canUndo, change, codeNow, dropOwn, newOwn, pasteOwn, plainDials, renameOwn, setDesign, setDial, setPaint, setPart, startFrom, surprise, undo } from '../lib/own.svelte';
  import { changeRoom, groundOfLook, groundOfOwn, setRoomScheme, type RoomScheme } from '../lib/room.svelte';
  import { say } from '../lib/say';
  import { setAccent, setBackground, setCoverBlur, setCoverGlow, settings, type Accent, type Background, type Look } from '../lib/settings.svelte';
  import { alike, dialNow, offers, saysOf } from '../lib/skin';
  import { isPainted, PAINTED_NAMES, THEME_NAMES, THEMES } from '../lib/themes';
  import { offer } from '../lib/undo';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Chips from './Chips.svelte';
  import Dial from './Dial.svelte';
  import Icon from './Icon.svelte';
  import LiveSwitch from './LiveSwitch.svelte';
  import PartPicture from './PartPicture.svelte';
  import Switch from './Switch.svelte';

  let { spotify, cover = null, side, onback }: { spotify: SpotifyAdapter; cover?: string | null; side: 'dark' | 'light'; /** to the themes */ onback: () => void } = $props();

  const design = $derived(settings.design);
  const own = $derived(settings.own.find((o) => o.id === settings.ownNow));

  const PLACES = [
    ['colours', 'Colours'],
    ['behind', 'Background'],
    ['letters', 'Lettering'],
    ['panels', 'Panels'],
    ['buttons', 'Buttons'],
    ['covers', 'Covers'],
    ['player', 'Player'],
  ] as const;
  type Place = (typeof PLACES)[number][0];
  let place = $state<Place>('colours');
  const SCHEMES = [
    ['auto', 'Automatic'],
    ['light', 'Always light'],
    ['dark', 'Always dark'],
  ] as const;
  const KINDS = [
    ['buttons', 'Small ones'],
    ['slab', 'Search and rows'],
    ['play', 'Play'],
  ] as const;
  let kind = $state<'buttons' | 'slab' | 'play'>('buttons');
  const BARS = [
    ['line', 'Progress line'],
    ['knob', 'Volume'],
  ] as const;
  let bar = $state<'line' | 'knob'>('line');
  /** what's seldom needed: copied, deleted, begun anew */
  let more = $state(false);
  /** it takes the themes' place: seen from its top, the keyboard in it */
  const begun = (node: HTMLElement) => {
    node.scrollIntoView?.({ block: 'start' });
    node.querySelector<HTMLElement>('.round')?.focus({ preventScroll: true });
  };
  // (the themes' lettering side by side: their fonts are there only once they're asked for)
  $effect(() => {
    if (place === 'letters') askLetters(offers('letters').map((f) => saysOf(f, 'dark').get('--nib-display') ?? '').join());
  });

  const nameOf = (f: From): string => (f === 'nibify' ? 'Nibify' : f === 'glass' ? 'Liquid Glass' : f === 'spotify' ? 'Spotify' : isPainted(f) ? THEMES[f].name : f === 'graphite' ? 'Plain' : THEMES[f].name);
  const from = (p: Part) => offers(p).map((f) => [f, nameOf(f)] as [From, string]);
  const LABELS: Record<Part, string> = { letters: 'Headings', panels: 'Panels', buttons: 'Small buttons', slab: 'Search and button rows', play: 'Play button', covers: 'Covers', line: 'Progress line', knob: 'Volume handle' };

  const OWN = 'own';
  const COLOURS: [string, string][] = [[OWN, 'My choice'], ['spotify', 'Spotify'], ...THEME_NAMES.map((t) => [t, THEMES[t].name] as [string, string])];
  const BACKGROUNDS = [
    ['album', 'Album colours'],
    ['spotify', 'Spotify black'],
    ['nibify', 'Warm dark'],
    ['custom', 'Pick…'],
  ] as const;
  const ACCENTS = [
    ['album', 'Album colour'],
    ['spotify', 'Spotify green'],
    ['custom', 'Pick…'],
  ] as const;
  const BEHINDS: [Behind, string][] = [['cover', 'Album cover'], ['blend', 'My colours'], ['plain', 'Nothing'], ['spotify', 'Black'], ...PAINTED_NAMES.map((t) => [t, THEMES[t].name] as [Behind, string])];
  type Shown = 'full' | 'faint' | 'none';
  const SHOWN = [
    ['full', 'Strong'],
    ['faint', 'Soft'],
    ['none', 'Off'],
  ] as const;
  const CLEARER = [
    ['deep', 'Deep'],
    ['light', 'Less'],
    ['clear', 'Almost none'],
  ] as const;
  const STUFF: [string, string][] = [['theirs', 'As the panels'], ['none', 'Smooth'], ...TEXTURES.map((t) => [t, t[0]!.toUpperCase() + t.slice(1)] as [string, string])];
  const GREYS = [
    ['theirs', 'As the covers'],
    ['no', 'In colour'],
    ['yes', 'Black and white'],
  ] as const;

  // (what your own choice gives, whatever's on now; and the album's, which needs its cover's colours)
  let tone = $state.raw<CoverTone | null>(null);
  $effect(() => {
    const url = cover;
    let on = true;
    if (url) void coverTone(url).then((t) => on && (tone = t), () => {});
    return () => (on = false);
  });
  const mine = $derived(own ? groundOfOwn({ ...own, design: { ...own.design, colours: null } }, tone, settings.scheme) : null);
  const album = $derived(groundFor(tone));
  const colourDots = (c: string): string => {
    const g = c === OWN ? mine : groundOfLook(c as Look, settings.scheme);
    return dots(g);
  };
  const dots = (g: Ground | null) => (g ? `--g:${g.ground};--a:${g.accent}` : '--g:var(--nib-room);--a:var(--nib-brass)');
  const behindPicture = (b: Behind): string => {
    if (b === 'cover') return cover ? `center / cover url("${cover}")` : 'linear-gradient(120deg, var(--nib-amb), var(--nib-room))';
    if (b === 'blend') return blendCss(design.blend);
    if (b === 'plain') return 'var(--nib-room)';
    return isPainted(b) ? THEMES[b][side].backdrop! : 'var(--sk-window, var(--nib-shade))';
  };
  const room = (how: () => void) => changeRoom(how);
  const pickBlend = (i: number, to: string) => setDesign({ blend: design.blend.map((c, j) => (j === i ? to : c)) });

  const SAID: Partial<Record<DialName, (n: number) => string>> = {
    titleSpace: (n) => (n ? `${n > 0 ? '+' : ''}${n}` : 'None'),
    titleWeight: (n) => (n < 400 ? 'Light' : n < 600 ? 'Normal' : n < 750 ? 'Bold' : 'Heavy'),
  };
  const PX: readonly DialName[] = ['panelRound', 'coverRound', 'titleSize', 'lineHigh', 'volumeHigh'];
  const STEPS: Partial<Record<DialName, number>> = { titleWeight: 100, panelSolid: 5, panelLine: 5, buttonRound: 5, slabRound: 5, playRound: 5, playGlow: 5, coverShadow: 5, coverTilt: 10, coverHalo: 5, knobSize: 5 };
  const saidOf = (d: DialName, n: number) => (design.dials[d] === null && !PX.includes(d) && d !== 'titleWeight' ? 'Auto' : (SAID[d]?.(n) ?? `${Math.round(n)}${PX.includes(d) ? ' px' : '%'}`));

  let code = $state<string | null>(null);
  let gone = $state(false);
  const copy = () => spotify.copy(codeNow()).then(() => say('Theme copied. Paste it anywhere to keep or share it.'), () => (code = codeNow()));
  const paste = (text: string) => {
    if (!text.trim()) return;
    let there = false;
    room(() => (there = pasteOwn(text)));
    if (there) code = null;
    else gone = true;
  };
  const drop = () => {
    const name = own?.name ?? 'Theme';
    let back = () => {};
    room(() => (back = dropOwn()));
    offer({ what: 'theme', text: `“${name}” deleted`, undone: 'Back again', back: () => room(back) });
  };
</script>

{#snippet dial(d: DialName, label: string)}
  {@const n = dialNow(design, d, side)}
  <Dial {label} value={n} min={DIALS[d][0]} max={DIALS[d][1]} step={STEPS[d] ?? 1} said={saidOf(d, n)} auto={saidOf(d, n) === 'Auto'} onset={(to) => setDial(d, to)} onplain={design.dials[d] === null ? null : () => setDial(d, null)} />
{/snippet}
{#snippet pieces(p: Part)}
  <Chips label={LABELS[p]} options={from(p)} value={alike(p, design.parts[p])} onpick={(f: From) => (p === 'panels' ? room(() => setPart(p, f)) : setPart(p, f))}>
    {#snippet before(f)}<PartPicture part={p} from={f} {side} {cover} />{/snippet}
  </Chips>
{/snippet}
{#snippet paint(p: PaintedPart, plain: string)}
  {@const c = design.paints[p]}
  <div class="row">
    <span class="lbl">{plain} colour</span>
    <span class="wells">
      {#if c}
        {@render well(`${plain} colour`, c, (to) => setPaint(p, to))}
        <button type="button" class="quiet" aria-label="{plain} colour: as the theme" onclick={() => setPaint(p, null)}>As the theme</button>
      {:else}
        <button type="button" class="quiet" aria-label="Pick: {plain} colour" onclick={() => setPaint(p, (mine ?? album)?.accent ?? '#d6a84e')}>Pick…</button>
      {/if}
    </span>
  </div>
{/snippet}
{#snippet well(label: string, value: string, onset: (c: string) => void)}
  <input class="well" type="color" aria-label={label} {value} oninput={(e) => onset(e.currentTarget.value)} />
{/snippet}

<section class="bare" {@attach begun}>
  <div class="mine">
    <div class="head">
      <button type="button" class="round" aria-label="All themes" title="All themes" onclick={onback}><Icon name="back" size={18} /></button>
      <input class="name" aria-label="The theme’s name" maxlength="40" value={own?.name ?? ''} onchange={(e) => renameOwn(e.currentTarget.value)} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <button type="button" class="quiet" disabled={!canUndo()} onclick={() => room(undo)}>Undo</button>
      <button type="button" class="quiet" aria-expanded={more} onclick={() => (more = !more)}>More</button>
    </div>
    {#if more}
      <div class="acts">
        <button type="button" onclick={() => room(surprise)}><Icon name="shuffle" size={16} />Surprise me</button>
        <button type="button" onclick={plainDials}><Icon name="repeat" size={16} />Reset fine-tuning</button>
        <button type="button" onclick={() => newOwn(undefined, undefined)}><Icon name="plus" size={16} />Duplicate</button>
        <button type="button" onclick={copy}><Icon name="link" size={16} />Copy</button>
        <button type="button" aria-expanded={code !== null} onclick={() => ((code = code === null ? '' : null), (gone = false))}><Icon name="open" size={16} />Paste</button>
        <button type="button" onclick={drop}><Icon name="trash" size={16} />Delete</button>
      </div>
      <span class="lbl">Start over from</span>
      <div class="starts">
        {#each [['album', 'Nibify'], ['glass', 'Liquid Glass'], ...COLOURS.slice(1)] as [l, name] (l)}
          <button type="button" onclick={() => room(() => startFrom(l as Look))}><i class="dots" style={l === 'album' || l === 'glass' ? dots(album) : colourDots(l!)}></i>{name}</button>
        {/each}
      </div>
    {/if}
    {#if code !== null}
      <input class="name code" aria-label="A copied theme" placeholder="Paste a copied theme here" value={code} oninput={(e) => paste(e.currentTarget.value)} />
      {#if gone}<small role="status">That isn’t a nibify theme. Copy it whole, from “nibify-theme:” on.</small>{/if}
    {/if}
  </div>
  <!-- (each with what it is in this theme now) -->
  <div class="places" role="tablist" aria-label="Parts of the theme">
    {#each PLACES as [p, name], i (p)}
      <button
        type="button"
        role="tab"
        aria-selected={place === p}
        tabindex={place === p ? 0 : -1}
        onclick={() => (place = p)}
        onkeydown={(e) => {
          const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? PLACES.length - 1 : 0;
          if (!by) return;
          e.preventDefault();
          place = PLACES[(i + by) % PLACES.length]![0];
          const tabs = e.currentTarget.parentElement!.children;
          (tabs[(i + by) % PLACES.length] as HTMLElement).focus();
        }}>
        <span class="now" aria-hidden="true">
          {#if p === 'colours'}<i class="dots" style={colourDots(design.colours ?? OWN)}></i>
          {:else if p === 'behind'}<i class="scene" style:background={behindPicture(design.behind)}></i>
          {:else}{@const part = p === 'player' ? 'line' : p}<PartPicture {part} from={design.parts[part]} {side} {cover} />{/if}
        </span>{name}</button>
    {/each}
  </div>

  {#if place === 'colours'}
    <Chips label="Brightness" options={SCHEMES} value={settings.scheme} onpick={(v: RoomScheme) => room(() => setRoomScheme(v))} />
    <Chips label="Colours" options={COLOURS} value={design.colours ?? OWN} onpick={(c: string) => room(() => setDesign({ colours: c === OWN ? null : (c as Colours) }))}>
      {#snippet before(c)}<i class="dots big" style={colourDots(c)}></i>{/snippet}
    </Chips>
    {#if design.colours === null}
      <Chips label="Room colour" options={BACKGROUNDS} value={settings.background} onpick={(v: Background) => room(() => change('background', () => setBackground(v)))}>
        {#snippet extra()}
          {#if settings.background === 'custom'}{@render well('Pick the background colour', settings.backgroundColour, (c) => change('background colour', () => setBackground('custom', c)))}{/if}
        {/snippet}
      </Chips>
    {:else}
      <Switch label="Another accent" hint="The progress line, buttons and outlines in a colour of your choice." on={design.accentToo} onflip={(accentToo) => setDesign({ accentToo })} />
    {/if}
    {#if design.colours === null || design.accentToo}
      <Chips label="Accent colour" options={ACCENTS} value={settings.accent} onpick={(v: Accent) => room(() => change('accent', () => setAccent(v)))}>
        {#snippet extra()}
          {#if settings.accent === 'custom'}{@render well('Pick the accent colour', settings.accentColour, (c) => change('accent colour', () => setAccent('custom', c)))}{/if}
        {/snippet}
      </Chips>
    {/if}
  {:else if place === 'behind'}
    <Chips
      label="Behind everything"
      options={BEHINDS}
      value={design.behind}
      onpick={(behind: Behind) => room(() => change('behind', () => ((settings.design.behind = behind), behind === 'cover' && setCoverGlow(true))))}>
      {#snippet before(b)}<i class="scene" style:background={behindPicture(b)}></i>{/snippet}
    </Chips>
    {#if design.behind === 'cover'}
      <Chips label="Album cover behind" options={SHOWN} value={settings.coverGlow ? settings.coverStrength : 'none'} onpick={(v: Shown) => room(() => change('glow', () => (v === 'none' ? setCoverGlow(false) : setCoverGlow(true, v))))} />
      {#if settings.coverGlow}<Chips label="Blur" options={CLEARER} value={settings.coverBlur} onpick={(v: Blur) => room(() => change('blur', () => setCoverBlur(v)))} />{/if}
    {:else if design.behind === 'blend'}
      <div class="row">
        <span class="lbl">Your four colours</span>
        <span class="wells">{#each design.blend as c, i (i)}{@render well(`Colour ${i + 1}`, c, (to) => pickBlend(i, to))}{/each}</span>
      </div>
    {:else if isPainted(design.behind)}
      <Dial label="Album’s colours in it" value={design.tint} min={0} max={100} step={5} said={design.tint ? `${design.tint}%` : 'None'} onset={(tint) => setDesign({ tint })} />
    {/if}
    {#if design.behind === 'cover' ? settings.coverGlow : design.behind === 'blend' || isPainted(design.behind)}
      <Dial label="Calmer" value={design.dim} min={0} max={90} step={5} said={design.dim ? `${design.dim}%` : 'Auto'} onset={(dim) => setDesign({ dim })} />
      <LiveSwitch hint="What’s behind flows slowly while music plays, the more the faster the song. The same under every look." />
    {/if}
  {:else if place === 'letters'}
    {@render pieces('letters')}
    <div class="row">
      <span class="txt"><span class="lbl">A font of your own</span><small>The name of one that’s on this computer. Empty: the one picked above.</small></span>
      <input class="name" aria-label="A font of your own" placeholder="Georgia" value={design.font} onchange={(e) => setDesign({ font: e.currentTarget.value.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) })} />
    </div>
    <div class="dials">{@render dial('titleSize', 'Size')}{@render dial('titleWeight', 'Weight')}{@render dial('titleSpace', 'Spacing')}</div>
    <Switch label="Capitals" on={design.capitals} onflip={(capitals) => setDesign({ capitals })} />
  {:else if place === 'panels'}
    {@render pieces('panels')}
    <div class="dials">
      {@render dial('panelRound', 'Corners')}
      {#if design.parts.panels !== 'glass'}{@render dial('panelLine', 'Edge')}{@render dial('panelSolid', 'Solid')}{/if}
    </div>
    {#if design.parts.panels !== 'glass'}{@render paint('panels', 'Panel')}{/if}
    {#if design.parts.panels !== 'glass'}
      <Chips label="Made of" options={STUFF} value={design.texture ?? 'theirs'} onpick={(t: string) => setDesign({ texture: t === 'theirs' ? null : (t as Design['texture']) })} />
    {/if}
  {:else if place === 'buttons'}
    <Chips label="Which buttons" options={KINDS} value={kind} onpick={(k: typeof kind) => (kind = k)} />
    {#if kind === 'buttons'}
    {@render pieces('buttons')}
    <div class="dials">{@render dial('buttonRound', 'Corners')}</div>
    {@render paint('buttons', 'Button')}
    {:else if kind === 'slab'}
    {@render pieces('slab')}
    <div class="dials">{@render dial('slabRound', 'Corners')}</div>
    {@render paint('slab', 'Row')}
    {:else}
    {@render pieces('play')}
    <div class="dials">{@render dial('playRound', 'Corners')}{@render dial('playGlow', 'Glow')}</div>
    {@render paint('play', 'Play button')}
    {/if}
  {:else if place === 'covers'}
    {@render pieces('covers')}
    <div class="dials">{@render dial('coverRound', 'Corners')}{@render dial('coverShadow', 'Shadow')}{@render dial('coverTilt', 'Tilt')}{@render dial('coverHalo', 'Glow when playing')}</div>
    <Chips label="Pictures" options={GREYS} value={design.grey === null ? 'theirs' : design.grey ? 'yes' : 'no'} onpick={(g: (typeof GREYS)[number][0]) => setDesign({ grey: g === 'theirs' ? null : g === 'yes' })} hint="Black and white: in colour under the hand, and while they play." />
  {:else}
    <Chips label="Which line" options={BARS} value={bar} onpick={(b: typeof bar) => (bar = b)} />
    {#if bar === 'line'}
    {@render pieces('line')}
    <div class="dials">{@render dial('lineHigh', 'Thickness')}</div>
    {@render paint('line', 'Line')}
    {:else}
    {@render pieces('knob')}
    <div class="dials">{@render dial('knobSize', 'Handle size')}{@render dial('volumeHigh', 'Volume thickness')}</div>
    {@render paint('knob', 'Volume')}
    {/if}
  {/if}
</section>

<style>
  .mine {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .name {
    min-width: 0;
    height: 40px;
    box-sizing: border-box;
    padding: 0 14px;
    border: 1px solid var(--nib-line);
    border-radius: var(--sk-row-r, 10px);
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 16px 'Manrope', sans-serif;
  }
  .name::placeholder {
    color: var(--nib-muted);
    font-weight: 500;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .head .name {
    flex: 1;
  }
  .round {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    margin-left: -8px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-ink);
    cursor: pointer;
  }
  .round:hover {
    background: var(--nib-glass2);
  }
  .code {
    font-weight: 500;
    font-size: 14px;
  }
  .acts,
  .starts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .acts button,
  .starts button,
  .quiet {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 14.5px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .acts button:hover:not(:disabled),
  .starts button:hover,
  .quiet:hover:not(:disabled) {
    background: var(--nib-glass2);
  }
  .quiet:disabled {
    opacity: 0.45;
    cursor: default;
  }
  button:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .starts button {
    padding-left: 8px;
  }
  /* a look's room, its accent in it */
  .dots {
    display: block;
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 50%, var(--a) 0 32%, transparent 35%), var(--g);
    box-shadow: 0 0 0 1px var(--nib-line);
  }
  .big {
    width: 44px;
    height: 44px;
  }
  .scene {
    display: block;
    width: 100%;
    height: 48px;
    border-radius: var(--sk-row-r, 9px);
    box-shadow: 0 0 0 1px var(--nib-line);
  }
  .places {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, auto);
    justify-content: stretch;
  }
  .bare {
    scroll-margin-top: 60px;
  }
  .bare > .places.places {
    padding: 8px;
  }
  .places button {
    display: grid;
    justify-items: center;
    gap: 3px;
    min-width: 0;
    padding: 8px 4px;
    border: 0;
    border-radius: var(--sk-row-r, 10px);
    background: none;
    color: var(--set-said, var(--nib-muted));
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .now {
    display: grid;
    place-items: center;
    width: 100%;
    height: 34px;
    overflow: clip;
  }
  .now > :global(.pic) {
    margin: -12px 0;
    width: 76px;
    height: 58px;
    scale: 0.6;
  }
  .now .scene {
    width: 44px;
    height: 28px;
    border-radius: 6px;
  }
  .places button:hover {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .places button[aria-selected='true'] {
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
    box-shadow: inset 0 0 0 1px var(--nib-brass);
    color: var(--nib-ink);
  }
  .dials {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 20px 32px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 28px;
  }
  .txt {
    display: flex;
    flex: 1 1 220px;
    flex-direction: column;
    gap: 3px;
  }
  .lbl {
    font-weight: 600;
  }
  .wells {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  small {
    text-wrap: pretty;
    color: var(--set-said, var(--nib-muted));
    font-size: 14.5px;
    line-height: 1.45;
  }
  /* a round colour well, the size of a chip */
  .well {
    width: 34px;
    height: 34px;
    padding: 0;
    border: 2px solid var(--nib-brass);
    border-radius: 50%;
    background: none;
    cursor: pointer;
    overflow: hidden;
  }
  .well::-webkit-color-swatch-wrapper {
    padding: 2px;
  }
  .well::-webkit-color-swatch {
    border: 0;
    border-radius: 50%;
  }
</style>
