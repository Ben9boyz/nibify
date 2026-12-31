<!--
  Back, on a sheet laid over another (parts/RecordStack.svelte): to the left, in words, where it leads. An arrow with a shaft:
  the plain arrowheads to the right (parts/AlbumDrop.svelte) go to the album or playlist beside this one.
-->
<script lang="ts">
  import Icon from './Icon.svelte';
  let { to, onback }: { to: string; onback: () => void } = $props();
</script>

<button class="back" type="button" onclick={onback} aria-label={to ? `Back to ${to}` : 'Back'} title="Back{to ? ` to ${to}` : ''} (Esc)"><Icon name="return" size={16} /><span>{to || 'Back'}</span></button>

<style>
  .back {
    position: absolute;
    z-index: 2;
    top: 16px;
    /* (in line with what's under it) */
    left: var(--back, 30px);
    display: inline-flex;
    align-items: center;
    gap: 8px;
    /* (clear of the buttons to the right) */
    max-width: min(340px, calc(100% - 200px));
    height: 36px;
    padding: 0 16px 0 12px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    /* (over any picture, and the names that scroll by under it: nothing shows through) */
    background: linear-gradient(var(--nib-glass) 0 0), var(--nib-panel);
    color: var(--nib-ink);
    font: 600 13px/1 'Manrope', system-ui, sans-serif;
    cursor: pointer;
  }
  .back span {
    overflow: hidden;
    padding: 3px 0;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .back :global(svg) {
    flex: none;
    transition: translate 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .back:hover {
    background: linear-gradient(var(--nib-glass2) 0 0), var(--nib-panel);
  }
  .back:hover :global(svg) {
    translate: -3px 0;
  }
  .back:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .back :global(svg) {
      transition: none;
    }
  }
</style>
