<script>
  export let open = false;
  import { view, navigate } from '../../stores/nav.js';
  import {
    topLevelCategories,
    subcategories,
    availableYears,
    accounts,
    filterAccounts,
    filterYear,
    includeTransfers,
    filterMonth,
    filterCategory,
    hasActiveFilters,
    clearFilters,
    alertTabs,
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

  function isTopCategoryActive(category) {
    if (!$filterCategory || $filterCategory === 'uncategorized') return false;
    return (
      $filterCategory.id === category.id ||
      $filterCategory.parentId === category.id
    );
  }
</script>

<aside id="sidebar" class:open>
  <nav>
    {#each navItems as item (item.id)}
      <button
        class="nav-btn"
        class:active={$view === item.id}
        on:click={() => navigate(item.id)}
      >
        {item.label}
        {#if $alertTabs.has(item.id)}
          <span class="alert-icon" aria-label="Alert">!</span>
        {/if}
      </button>
    {/each}
  </nav>

  <label class="toggle">
    <input type="checkbox" bind:checked={$includeTransfers} />
    Include transfers in totals
  </label>

  <section class="filters" aria-labelledby="filters-heading">
    <h2 id="filters-heading">Filters</h2>

    <button class="clear" disabled={!$hasActiveFilters} on:click={clearFilters}>
      Clear all filters
    </button>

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

    <p class="filter-label">Month</p>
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

    <p class="filter-label">Category</p>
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
    {#each $topLevelCategories as category (category.id)}
      <button
        class="chip"
        class:active={isTopCategoryActive(category)}
        on:click={() => filterCategory.set(category)}>{category.name}</button
      >
    {/each}

    {#if $filterCategory && $filterCategory !== 'uncategorized'}
      {@const selectedCategory =
        $filterCategory.parentId == null
          ? $filterCategory
          : $topLevelCategories.find(
              (category) => category.id === $filterCategory.parentId
            )}
      {@const childCategories = $subcategories.filter(
        (category) => category.parentId === selectedCategory?.id
      )}
      {#if selectedCategory && childCategories.length > 0}
        <div class="subcategory-filter">
          <p class="filter-label subcategory-filter-label">
            {selectedCategory.name} subcategories
          </p>
          <button
            class="chip subcategory-chip"
            class:active={$filterCategory?.id === selectedCategory.id}
            on:click={() => filterCategory.set(selectedCategory)}
          >
            All
          </button>
          {#each childCategories as category (category.id)}
            <button
              class="chip subcategory-chip"
              class:active={$filterCategory?.id === category.id}
              on:click={() => filterCategory.set(category)}
            >
              {category.name}
            </button>
          {/each}
        </div>
      {/if}
    {/if}

    <p class="filter-label">Merchant</p>
    <MerchantPicker />
  </section>
</aside>
