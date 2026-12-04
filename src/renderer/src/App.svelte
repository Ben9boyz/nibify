<script lang="ts">
  import type { Account } from '@shared/types'
  import Login from './Login.svelte'
  import Library from './Library.svelte'

  let account = $state<Account | null>(null)
  let checking = $state(true)
  let problem = $state<string | null>(null)

  async function check(): Promise<void> {
    checking = true
    problem = null
    const r = await window.nibify.account()
    if (r.ok) account = r.value
    else problem = r.error
    checking = false
  }

  void check()
</script>

{#if checking}
  <div class="hush" aria-live="polite">
    <div class="spinner" aria-hidden="true"></div>
  </div>
{:else if problem && !account}
  <div class="hush">
    <p>{problem}</p>
    <button class="retry" onclick={check}>Try again</button>
  </div>
{:else if account}
  <Library {account} onlogout={() => (account = null)} />
{:else}
  <Login onlogin={(a) => (account = a)} />
{/if}

<style>
  .hush {
    height: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    color: var(--ink-2);
    padding: 16px;
    text-align: center;
  }
  .spinner {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: radial-gradient(circle, var(--brass) 0 5px, var(--vinyl) 6px 100%);
    box-shadow: inset 0 0 0 9px #ffffff08, inset 0 0 0 15px #00000040;
    animation: spin 1.6s linear infinite;
  }
  .retry {
    border: 1px solid var(--line);
    background: var(--card);
    border-radius: 999px;
    padding: 8px 16px;
    cursor: pointer;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
</style>
