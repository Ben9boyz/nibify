<script lang="ts">
  // A short note at the bottom of the window; its look is the draft's .toast (app.css).
  import { toast } from '../lib/toast.svelte'
</script>

<div class="toast" class:on={toast.text !== ''} role="status" aria-live="polite">{toast.text}</div>
