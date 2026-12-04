<script lang="ts">
  import { toast } from '../lib/toast.svelte'
</script>

<div class="toast" class:on={toast.text !== ''} role="status" aria-live="polite">{toast.text}</div>

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: 26px;
    z-index: 60;
    translate: -50% 12px;
    padding: 9px 16px;
    border-radius: 999px;
    background: var(--paper);
    color: var(--paper-ink);
    font-size: 14px;
    font-weight: 600;
    box-shadow: 0 12px 30px -10px #000;
    opacity: 0;
    pointer-events: none;
    transition:
      opacity 180ms,
      translate 180ms;
  }
  .toast.on {
    opacity: 1;
    translate: -50% 0;
  }
</style>
