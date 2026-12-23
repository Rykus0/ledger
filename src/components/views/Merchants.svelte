<script>
  import {
    merchants,
    transactions,
    categories,
    filteredTxs,
    reportTxs,
    hasActiveFilters,
    drillDown,
  } from '../../stores/data.js';
  import {
    addMerchant,
    updateMerchant,
    removeMerchant,
    spendForMerchant,
    mergeNameCandidates,
    mergeMerchants,
  } from '../../stores/data.js';
  import { usd, generateRandomColor } from '../../lib/format.js';
  import Button from '../ui/Button.svelte';
  import SpendingByMerchant from '../charts/SpendingByMerchant.svelte';

  let newName = '';
  let newColor = generateRandomColor();
  let editingId = null;
  let editName = '';
  let editColor = '';
  let newCategoryId = null;
  let editCategoryId = null;

  $: sortedCategories = $categories.toSorted((a, b) =>
    a.name.localeCompare(b.name)
  );
  $: categoryNames = new Map($categories.map((c) => [c.id, c.name]));

  let filterText = '';
  $: needle = filterText.trim().toLowerCase();
  // With sidebar filters on, list only merchants that have matching transactions
  $: matchingIds = new Set($filteredTxs.map((tx) => tx.merchantId));
  // Text matches the current or a statement name. The edited row stays put.
  $: visibleMerchants = $merchants
    .filter(
      (m) =>
        m.id === editingId ||
        ((!$hasActiveFilters || matchingIds.has(m.id)) &&
          [m.name, m.originalName, ...(m.aliases ?? [])].some((name) =>
            name?.toLowerCase().includes(needle)
          ))
    )
    .toSorted((a, b) => a.name.localeCompare(b.name));

  let checkedIds = [];
  let chosenTargetId = null;
  let excludedNames = [];
  let mergeError = '';

  $: selected = $merchants.filter((m) => checkedIds.includes(m.id));
  $: selectedIds = selected.map((m) => m.id);
  $: targetId = selectedIds.includes(chosenTargetId)
    ? chosenTargetId
    : selectedIds[0];
  $: target = selected.find((m) => m.id === targetId);
  $: candidates = mergeNameCandidates(
    targetId,
    selectedIds,
    $merchants,
    $transactions
  );

  // Not bind:group, which forgets selections the filter has hidden
  function toggleChecked(id) {
    checkedIds = checkedIds.includes(id)
      ? checkedIds.filter((checked) => checked !== id)
      : [...checkedIds, id];
  }

  function clearSelection() {
    checkedIds = [];
    chosenTargetId = null;
    excludedNames = [];
    mergeError = '';
  }

  function toggleName(name) {
    excludedNames = excludedNames.includes(name)
      ? excludedNames.filter((n) => n !== name)
      : [...excludedNames, name];
  }

  async function handleMerge() {
    const count = selected.length - 1;
    const noun = count === 1 ? 'merchant' : 'merchants';
    const message = `Merge ${count} ${noun} into "${target.name}"? This cannot be undone.`;
    if (!confirm(message)) return;
    const names = candidates
      .map((c) => c.name)
      .filter((name) => !excludedNames.includes(name));
    try {
      await mergeMerchants(targetId, selectedIds, names);
      clearSelection();
    } catch (error) {
      mergeError = `Merge failed, nothing was changed. ${error.message}`;
    }
  }

  async function handleAdd() {
    if (!newName.trim()) return;
    await addMerchant(newName.trim(), newColor, newCategoryId);
    newName = '';
    newCategoryId = null;
    newColor = generateRandomColor();
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') handleAdd();
  }

  function startEdit(merchant) {
    editingId = merchant.id;
    editName = merchant.name;
    editColor = merchant.color;
    editCategoryId = merchant.categoryId ?? null;
  }

  async function handleSave() {
    if (!editName.trim()) return;
    await updateMerchant(editingId, editName.trim(), editColor, editCategoryId);
    editingId = null;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function handleDelete(id) {
    if (confirm('Delete this merchant? Transactions will be unassigned.')) {
      await removeMerchant(id);
    }
  }
</script>

<div class="container">
  <h2>Merchants</h2>

  <!-- Add new merchant -->
  <div class="form">
    <input
      type="text"
      placeholder="Merchant name"
      bind:value={newName}
      on:keydown={handleKeyDown}
    />
    <select bind:value={newCategoryId} aria-label="Merchant category">
      <option value={null}>No category</option>
      {#each sortedCategories as category (category.id)}
        <option value={category.id}>{category.name}</option>
      {/each}
    </select>
    <input type="color" bind:value={newColor} />
    <Button on:click={handleAdd} prominence="primary">Add Merchant</Button>
  </div>

  <!-- Merge panel -->
  {#if checkedIds.length > 0}
    <section class="merge" aria-label="Merge merchants">
      {#if selected.length < 2}
        <p class="muted">Select at least one more merchant to merge.</p>
      {:else}
        <fieldset>
          <legend>Keep this merchant</legend>
          {#each selected as merchant (merchant.id)}
            <label>
              <input
                type="radio"
                name="target"
                checked={merchant.id === targetId}
                on:change={() => (chosenTargetId = merchant.id)}
              />
              {merchant.name}
              <span class="muted">
                ({categoryNames.get(merchant.categoryId) ?? 'no category'})
              </span>
            </label>
          {/each}
        </fieldset>

        {#if candidates.length > 0}
          <fieldset>
            <legend>Send these names to {target.name} on future imports</legend>
            {#each candidates as candidate (candidate.name)}
              <label>
                <input
                  type="checkbox"
                  checked={!excludedNames.includes(candidate.name)}
                  on:change={() => toggleName(candidate.name)}
                />
                {candidate.name}
                <span class="muted">
                  ({candidate.count}
                  {candidate.count === 1 ? 'transaction' : 'transactions'})
                </span>
              </label>
            {/each}
          </fieldset>
        {/if}
      {/if}

      {#if mergeError}
        <p class="debit" role="alert">{mergeError}</p>
      {/if}

      <div class="actions">
        {#if selected.length >= 2}
          <Button prominence="primary" on:click={handleMerge}>
            Merge into {target.name}
          </Button>
        {/if}
        <Button prominence="secondary" on:click={clearSelection}>
          Clear selection
        </Button>
      </div>
    </section>
  {/if}

  <!-- Merchants list -->
  {#if $merchants.length === 0}
    <p class="muted" style="text-align: center; padding: var(--s5)">
      No merchants yet. Import a CSV to auto-extract merchants, or add one
      manually.
    </p>
  {:else}
    <div class="layout">
      <div class="chart">
        <h3>By Merchant</h3>
        <SpendingByMerchant merchants={$merchants} transactions={$reportTxs} />
      </div>

      <div class="list-column">
        <input
          type="search"
          class="filter"
          placeholder="Filter merchants…"
          aria-label="Filter merchants"
          bind:value={filterText}
          on:keydown={(event) => {
            if (event.key === 'Escape') filterText = '';
          }}
        />
        {#if needle || $hasActiveFilters}
          <p class="muted filter-count" role="status">
            {visibleMerchants.length} of {$merchants.length} merchants
          </p>
        {/if}
        <div class="list">
          {#each visibleMerchants as merchant (merchant.id)}
            <div class="item">
              {#if editingId === merchant.id}
                <!-- Edit mode -->
                <div class="edit-row">
                  <input
                    type="text"
                    value={editName}
                    on:input={(event) => (editName = event.target.value)}
                    on:keydown={(event) => {
                      if (event.key === 'Enter') handleSave();
                      if (event.key === 'Escape') cancelEdit();
                    }}
                  />
                  <select
                    bind:value={editCategoryId}
                    aria-label="Merchant category"
                  >
                    <option value={null}>No category</option>
                    {#each sortedCategories as category (category.id)}
                      <option value={category.id}>{category.name}</option>
                    {/each}
                  </select>
                  <input type="color" bind:value={editColor} />
                  <Button prominence="primary" on:click={handleSave}
                    >Save</Button
                  >
                  <Button prominence="secondary" on:click={cancelEdit}
                    >Cancel</Button
                  >
                </div>
              {:else}
                <!-- Display mode -->
                <div class="display-row">
                  <input
                    type="checkbox"
                    aria-label="Select {merchant.name} for merging"
                    checked={checkedIds.includes(merchant.id)}
                    on:change={() => toggleChecked(merchant.id)}
                  />
                  <div
                    class="color-badge"
                    style="background-color: {merchant.color}"
                  />
                  <div class="info">
                    <div class="name">
                      <button
                        class="link"
                        title="Show transactions"
                        on:click={() => drillDown({ merchantId: merchant.id })}
                      >
                        {merchant.name}
                      </button>
                    </div>
                    {#if categoryNames.has(merchant.categoryId)}
                      <div class="category">
                        {categoryNames.get(merchant.categoryId)}
                      </div>
                    {/if}
                    <div class="spend">
                      {usd(spendForMerchant(merchant.id, $reportTxs))}
                    </div>
                  </div>
                  <div class="actions">
                    <Button
                      prominence="secondary"
                      on:click={() => startEdit(merchant)}
                    >
                      Edit
                    </Button>
                    <Button
                      prominence="urgent"
                      on:click={() => handleDelete(merchant.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .container {
    padding: var(--s5);
    max-width: 1200px;
    margin: 0 auto;
  }

  h2 {
    margin: 0 0 var(--s5) 0;
    font-family: var(--font-display);
    font-size: 1.5rem;
    color: var(--ink);
  }

  .form {
    display: flex;
    gap: var(--s3);
    margin-bottom: var(--s5);
    background: var(--paper-warm);
    padding: var(--s4);
    border-radius: var(--radius);
  }

  .form input[type='text'] {
    flex: 1;
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    background: white;
    color: var(--ink);
  }

  .form input[type='text']:focus {
    outline: none;
    border-color: var(--accent-hi);
    box-shadow: 0 0 0 2px rgba(193, 127, 42, 0.2);
  }

  .form input[type='color'] {
    width: 50px;
    height: 40px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    cursor: pointer;
  }

  .merge {
    position: sticky;
    top: 0;
    z-index: 1;
    max-height: 60vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    margin-bottom: var(--s5);
    padding: var(--s4);
    background: var(--paper);
    border: 1px solid var(--accent-tag);
    border-radius: var(--radius);
  }

  .merge fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    margin: 0;
    padding: 0;
    border: none;
  }

  .merge legend {
    margin-bottom: var(--s2);
    color: var(--ink-muted);
  }

  .merge p {
    margin: 0;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }

  .item {
    background: var(--paper-warm);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    overflow: hidden;
  }

  .display-row {
    display: flex;
    align-items: center;
    gap: var(--s4);
    padding: var(--s4);
  }

  .color-badge {
    width: 32px;
    height: 32px;
    border-radius: var(--radius);
    flex-shrink: 0;
    border: 1px solid var(--rule);
  }

  .info {
    flex: 1;
  }

  .name {
    font-family: var(--font-mono);
    color: var(--ink);
    font-weight: 500;
    margin-bottom: var(--s1);
  }

  select {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    background: white;
    color: var(--ink);
    cursor: pointer;
  }

  .category {
    color: var(--accent-tag);
    font-size: 0.875rem;
    margin-bottom: var(--s1);
  }

  .filter {
    width: 100%;
    margin-bottom: var(--s3);
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    background: white;
    color: var(--ink);
  }

  .filter-count {
    margin-bottom: var(--s3);
    font-size: 0.875rem;
  }

  .link {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }

  .chart {
    margin-bottom: var(--s5);
  }

  /* Chart sits above the list until there is room for it alongside */
  @media (min-width: 1200px) {
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      gap: var(--s5);
      align-items: start;
    }

    .list-column {
      grid-area: 1 / 1;
    }

    .chart {
      grid-area: 1 / 2;
      position: sticky;
      top: 0;
    }
  }

  .spend {
    font-family: var(--font-mono);
    color: var(--ink-muted);
    font-size: 0.875rem;
  }

  .actions {
    display: flex;
    gap: var(--s2);
  }

  .edit-btn,
  .delete-btn {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: white;
    color: var(--ink);
    font-family: var(--font-mono);
    cursor: pointer;
    font-size: 0.875rem;
    transition: all 0.2s;
  }

  .edit-btn:hover {
    background: var(--paper-rule);
    border-color: var(--accent-tag);
  }

  .delete-btn:hover {
    background: #fee;
    border-color: var(--accent-debit);
    color: var(--accent-debit);
  }

  .edit-row {
    flex-wrap: wrap;
    display: flex;
    gap: var(--s3);
    padding: var(--s4);
    background: white;
  }

  .edit-row input[type='text'] {
    flex: 1;
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
  }

  .edit-row input[type='text']:focus {
    outline: none;
    border-color: var(--accent-hi);
  }

  .edit-row input[type='color'] {
    width: 50px;
    height: 40px;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    cursor: pointer;
  }

  .edit-row button {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    cursor: pointer;
    font-size: 0.875rem;
    transition: all 0.2s;
    background: white;
    color: var(--ink);
  }

  .edit-row button:hover {
    background: var(--accent-tag);
    color: white;
    border-color: var(--accent-tag);
  }

  .edit-row button.secondary {
    background: var(--paper-rule);
  }

  .edit-row button.secondary:hover {
    background: var(--rule);
  }

  .muted {
    color: var(--ink-muted);
  }
</style>
