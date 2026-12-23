<script>
  import { view, navigate } from '../../stores/nav.js';
  import {
    categories,
    availableYears,
    accounts,
    filterAccounts,
    filterYear,
    includeTransfers,
    filterMonth,
    filterCategory,
    hasActiveFilters,
    clearFilters,
  } from '../../stores/data.js';
  import { MONTHS } from '../../lib/format.js';
  import MerchantPicker from '../ui/MerchantPicker.svelte';

  const navItems = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'categories', label: 'Categories' },
    { id: 'merchants', label: 'Merchants' },
    { id: 'uploads', label: 'Data / Uploads' },
    { id: 'recurring', label: 'Recurring' },
    { id: 'compare', label: 'Compare' },
  ];

  const months = MONTHS.slice(1).map((name, index) => ({
    num: index + 1,
    name,
  }));
</script>

<aside>
  <nav>
    {#each navItems as item (item.id)}
      <button
        class="nav-btn"
        class:active={$view === item.id}
        on:click={() => navigate(item.id)}
      >
        {item.label}
      </button>
    {/each}
  </nav>

  <div class="filters">
    {#if $accounts.length > 0}
      <p class="filter-label">Account</p>
      <button
        class="chip"
        class:active={$filterAccounts.length === 0}
        on:click={() => filterAccounts.set([])}
      >
        All
      </button>
      {#each $accounts as account (account.id)}
        <button
          class="chip"
          class:active={$filterAccounts.includes(account.id)}
          aria-pressed={$filterAccounts.includes(account.id)}
          on:click={() =>
            filterAccounts.update((ids) =>
              ids.includes(account.id)
                ? ids.filter((id) => id !== account.id)
                : [...ids, account.id]
            )}
        >
          {account.name}
        </button>
      {/each}
    {/if}
    <button class="clear" disabled={!$hasActiveFilters} on:click={clearFilters}>
      Clear all filters
    </button>

    <label class="toggle">
      <input type="checkbox" bind:checked={$includeTransfers} />
      Include transfers in totals
    </label>

    <p class="filter-label">Year</p>
    <button
      class="chip"
      class:active={$filterYear.length === 0}
      on:click={() => filterYear.set([])}>All</button
    >
    {#each $availableYears as y (y)}
      <button
        class="chip"
        class:active={$filterYear.includes(y)}
        on:click={() => {
          if ($filterYear.includes(y)) {
            const deleteIndex = $filterYear.indexOf(y);
            $filterYear.splice(deleteIndex, 1);
            filterYear.update(() => $filterYear);
          } else {
            filterYear.update((oldFilterYear) => [...oldFilterYear, y]);
          }
        }}
      >
        {y}
      </button>
    {/each}

    <p class="filter-label" style="margin-top: var(--s4)">Month</p>
    <button
      class="chip"
      class:active={$filterMonth.length === 0}
      on:click={() => filterMonth.set([])}>All</button
    >
    {#each months as m (m.num)}
      <button
        class="chip"
        class:active={$filterMonth.includes(m.num)}
        on:click={() => {
          if ($filterMonth.includes(m.num)) {
            const deleteIndex = $filterMonth.indexOf(m.num);
            $filterMonth.splice(deleteIndex, 1);
            filterMonth.update(() => $filterMonth);
          } else {
            filterMonth.update((oldFilterMonth) => [...oldFilterMonth, m.num]);
          }
        }}
      >
        {m.name}
      </button>
    {/each}

    <p class="filter-label" style="margin-top: var(--s4)">Category</p>
    <button
      class="chip"
      class:active={$filterCategory === null}
      on:click={() => filterCategory.set(null)}>All</button
    >
    <button
      class="chip"
      class:active={$filterCategory === 'uncategorized'}
      on:click={() => filterCategory.set('uncategorized')}>Uncategorized</button
    >
    {#each $categories.toSorted((a, b) => a.name > b.name) as c (c.id)}
      <button
        class="chip"
        class:active={$filterCategory === c}
        on:click={() => filterCategory.set(c)}>{c.name}</button
      >
    {/each}

    <p class="filter-label" style="margin-top: var(--s4)">Merchant</p>
    <MerchantPicker />
  </div>
</aside>

<style>
  aside {
    width: var(--sidebar-w);
    flex-shrink: 0;
    border-right: 1px solid var(--rule);
    background: var(--paper-warm);
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: var(--s4) 0;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 var(--s3);
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 var(--s3);
  }
  .nav-btn {
    text-align: left;
    padding: var(--s2) var(--s3);
    border: none;
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 12px;
    cursor: pointer;
    border-radius: var(--radius);
    transition:
      background 0.15s,
      color 0.15s;
    transition:
      background 0.15s,
      color 0.15s;
  }
  .nav-btn:hover {
    background: var(--paper-rule);
    color: var(--ink);
  }
  .nav-btn.active {
    background: var(--ink);
    color: var(--paper);
  }
  .nav-btn:hover {
    background: var(--paper-rule);
    color: var(--ink);
  }
  .nav-btn.active {
    background: var(--ink);
    color: var(--paper);
  }

  .filters {
    margin-top: var(--s5);
    padding: 0 var(--s3);
    display: flex;
    flex-wrap: wrap;
    gap: var(--s1);
    align-items: center;
  }
  .toggle {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--s2);
    margin-bottom: var(--s3);
    font-size: 11px;
    color: var(--ink-muted);
    cursor: pointer;
  }
  .clear {
    width: 100%;
    margin-bottom: var(--s3);
    padding: var(--s1) var(--s2);
    border: 1px solid var(--ink-muted);
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .clear:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .filter-label {
    width: 100%;
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-faint);
    margin-bottom: 2px;
  }
  .chip {
    padding: 2px var(--s2);
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .chip:hover {
    border-color: var(--ink-muted);
    color: var(--ink);
  }
  .chip.active {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }
  .chip:hover {
    border-color: var(--ink-muted);
    color: var(--ink);
  }
  .chip.active {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }
</style>
