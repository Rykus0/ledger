<script>
  import { createEventDispatcher } from 'svelte';
  export let items = []; // [{ id, label }]
  export let current;
  const dispatch = createEventDispatcher();
  let drawer;

  function go(id) {
    drawer.close();
    dispatch('navigate', id);
  }
</script>

<header>
  <button class="toggle" aria-label="Open menu" on:click={() => drawer.showModal()}>
    <span></span><span></span><span></span>
  </button>
  <strong>Ledger</strong>
</header>

<!-- A modal dialog traps focus and closes on Escape. Clicking the backdrop targets the dialog itself. -->
<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
<dialog bind:this={drawer} on:click={(e) => e.target === drawer && drawer.close()}>
  <nav>
    <button class="close" on:click={() => drawer.close()}>Close</button>
    {#each items as item (item.id)}
      <button aria-current={item.id === current ? 'page' : undefined} on:click={() => go(item.id)}>
        {item.label}
      </button>
    {/each}
  </nav>
</dialog>

<style>
  header, dialog { --bg: var(--paper, #f3ead7); --fg: var(--ink, #2b2620); }
  header {
    display: none;
    position: sticky; top: 0; z-index: 10;
    align-items: center; gap: var(--s3, 12px);
    padding: calc(env(safe-area-inset-top) + 8px) 12px 8px;
    background: var(--bg); color: var(--fg);
    border-bottom: 1px solid var(--fg);
    font: 1.4rem 'DM Serif Display', serif;
  }
  button { background: none; border: 0; color: inherit; cursor: pointer; }
  .toggle { width: 44px; height: 44px; display: grid; place-content: center; gap: 5px; }
  .toggle span { width: 22px; height: 2px; background: currentColor; }
  dialog {
    margin: 0; padding: 0; border: 0;
    border-right: 1px solid var(--fg);
    width: min(80vw, 300px);
    height: 100%; max-height: 100%;
    background: var(--bg); color: var(--fg);
  }
  dialog[open] { animation: slide 0.2s ease-out; }
  dialog::backdrop { background: rgb(0 0 0 / 0.4); }
  nav {
    display: flex; flex-direction: column; min-height: 100%; box-sizing: border-box;
    padding: calc(env(safe-area-inset-top) + 8px) 0 env(safe-area-inset-bottom);
  }
  nav button {
    min-height: 48px; padding: 0 20px; text-align: left;
    font: 1rem 'DM Mono', monospace;
  }
  nav .close { align-self: flex-end; }
  [aria-current='page'] { box-shadow: inset 4px 0 #9e3b2f; font-weight: 500; }
  @keyframes slide { from { transform: translateX(-100%); } }
  @media (max-width: 720px) { header { display: flex; } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
</style>
