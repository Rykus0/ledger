<script>
  import { merchants, filterMerchant } from '../../stores/data.js';

  let query = '';
  let open = false;

  $: needle = query.trim().toLowerCase();
  $: matches = $merchants
    .filter((m) => m.name.toLowerCase().includes(needle))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  function select(merchant) {
    filterMerchant.set(merchant);
    query = '';
    open = false;
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      query = '';
      open = false;
    } else if (event.key === 'Enter' && needle && matches.length > 0) {
      select(matches[0]);
    } else {
      open = true;
    }
  }

  function onFocusout(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) open = false;
  }
</script>

<div class="picker" on:focusout={onFocusout}>
  {#if $filterMerchant}
    <button
      class="selected"
      aria-label="Clear merchant filter: {$filterMerchant.name}"
      on:click={() => select(null)}
    >
      <span>{$filterMerchant.name}</span>
      <span aria-hidden="true">×</span>
    </button>
  {/if}

  <input
    type="search"
    placeholder="Search merchants…"
    aria-label="Search merchants"
    bind:value={query}
    on:focus={() => (open = true)}
    on:click={() => (open = true)}
    on:input={() => (open = true)}
    on:keydown={onKeydown}
  />

  {#if open}
    <ul>
      {#each matches as merchant (merchant.id)}
        <li>
          <!-- preventDefault keeps focus on the input until the click lands -->
          <button
            class="option"
            class:active={$filterMerchant?.id === merchant.id}
            on:mousedown|preventDefault
            on:click={() => select(merchant)}
          >
            {merchant.name}
          </button>
        </li>
      {:else}
        <li class="none">No matching merchants</li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .picker {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--s1);
  }
  input,
  .selected,
  .option {
    width: 100%;
    font-family: var(--font-mono);
    font-size: 11px;
    border-radius: var(--radius);
  }
  input {
    padding: var(--s1) var(--s2);
    border: 1px solid var(--rule);
    background: var(--paper);
    color: var(--ink);
  }
  .selected {
    display: flex;
    justify-content: space-between;
    gap: var(--s2);
    padding: var(--s1) var(--s2);
    border: 1px solid var(--ink);
    background: var(--ink);
    color: var(--paper);
    cursor: pointer;
    text-align: left;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 200px;
    overflow-y: auto;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper);
  }
  .option {
    padding: var(--s1) var(--s2);
    border: none;
    background: transparent;
    color: var(--ink-muted);
    text-align: left;
    cursor: pointer;
  }
  .option:hover,
  .option:focus-visible,
  .option.active {
    background: var(--paper-rule);
    color: var(--ink);
  }
  .none {
    padding: var(--s1) var(--s2);
    font-size: 11px;
    color: var(--ink-faint);
  }
</style>
