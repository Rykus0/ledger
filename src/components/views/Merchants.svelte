<script>
  import { onDestroy } from 'svelte';
  import {
    merchants,
    transactions,
    recurring,
    subcategories,
    filteredTxs,
    reportTxs,
    hasActiveFilters,
    drillDown,
  } from '../../stores/data.js';
  import {
    addMerchant,
    updateMerchant,
    removeMerchant,
    removeMerchants,
    restoreMerchants,
    spendForMerchant,
    mergeNameCandidates,
    mergeMerchants,
  } from '../../stores/data.js';
  import { usd, generateRandomColor } from '../../lib/format.js';
  import Button from '../ui/Button.svelte';
  import CategoryPicker from '../ui/CategoryPicker.svelte';
  import SpendingByMerchant from '../charts/SpendingByMerchant.svelte';

  let newName = '';
  let newColor = generateRandomColor();
  let editingId = null;
  let editName = '';
  let editColor = '';
  let newCategoryId = null;
  let editCategoryId = null;

  $: categoryNames = new Map($subcategories.map((c) => [c.id, c.name]));
  $: categoryColors = new Map($subcategories.map((c) => [c.id, c.color]));

  let filterText = '';
  $: needle = filterText.trim().toLowerCase();
  $: associatedMerchantIds = new Set(
    $transactions
      .filter((transaction) => transaction.merchantId != null)
      .map((transaction) => transaction.merchantId)
  );
  $: unusedMerchants = $merchants.filter(
    (merchant) => !associatedMerchantIds.has(merchant.id)
  );
  $: canDeleteUnused =
    !$hasActiveFilters && needle.length === 0 && unusedMerchants.length > 0;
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
  let undoRecords = [];
  let undoMessage = '';
  let undoTimeout;

  onDestroy(() => clearTimeout(undoTimeout));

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

  async function handleDeleteUnused() {
    if (!canDeleteUnused) return;
    const count = unusedMerchants.length;
    if (
      !confirm(
        `Delete ${count} merchant${count === 1 ? '' : 's'} with no associated transactions?`
      )
    ) {
      return;
    }

    undoRecords = unusedMerchants.map((merchant) => ({
      merchant: { ...merchant },
      recurring: $recurring
        .filter((item) => item.merchantId === merchant.id)
        .map((item) => ({ ...item })),
    }));
    await removeMerchants(unusedMerchants.map((merchant) => merchant.id));
    undoMessage = `Deleted ${count} unused merchant${count === 1 ? '' : 's'}.`;
    clearTimeout(undoTimeout);
    undoTimeout = setTimeout(() => {
      undoRecords = [];
      undoMessage = '';
    }, 10_000);
  }

  async function handleUndoDeleteUnused() {
    if (undoRecords.length === 0) return;
    clearTimeout(undoTimeout);
    const count = undoRecords.length;
    await restoreMerchants(undoRecords);
    undoRecords = [];
    undoMessage = `Restored ${count} merchant${count === 1 ? '' : 's'}.`;
    undoTimeout = setTimeout(() => {
      undoMessage = '';
    }, 10_000);
  }
</script>

<div class="container">
  <h2>Merchants</h2>

  <!-- Add new merchant -->
  <form class="form merchant-form" on:submit|preventDefault={handleAdd}>
    <input
      type="text"
      placeholder="Merchant name"
      bind:value={newName}
      required
    />
    <CategoryPicker
      label="Merchant category"
      noneLabel="No category"
      value={newCategoryId}
      on:change={(event) => (newCategoryId = event.detail)}
    />
    <input type="color" bind:value={newColor} />
    <Button type="submit" prominence="primary">Add Merchant</Button>
  </form>

  <div class="actions">
    <Button
      prominence="urgent"
      disabled={!canDeleteUnused}
      on:click={handleDeleteUnused}
    >
      Delete {unusedMerchants.length} unused merchant{unusedMerchants.length ===
      1
        ? ''
        : 's'}
    </Button>
  </div>

  {#if undoMessage}
    <p role="status">
      {undoMessage}
      {#if undoRecords.length > 0}
        <button type="button" class="link" on:click={handleUndoDeleteUnused}>
          Undo
        </button>
      {/if}
    </p>
  {/if}

  <!-- Merge panel -->
  {#if checkedIds.length > 0}
    <form
      class="merge"
      aria-label="Merge merchants"
      on:submit|preventDefault={handleMerge}
    >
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
          <Button type="submit" prominence="primary">
            Merge into {target.name}
          </Button>
        {/if}
        <Button prominence="secondary" on:click={clearSelection}>
          Clear selection
        </Button>
      </div>
    </form>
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
                <form
                  class="edit-row merchant-edit-card"
                  on:submit|preventDefault={handleSave}
                >
                  <div class="merchant-edit-color">
                    <label for="merchant-color-{merchant.id}">Color</label>
                    <input
                      id="merchant-color-{merchant.id}"
                      type="color"
                      bind:value={editColor}
                    />
                  </div>
                  <div class="merchant-edit-details">
                    <label for="merchant-name-{merchant.id}">Description</label>
                    <input
                      id="merchant-name-{merchant.id}"
                      type="text"
                      value={editName}
                      on:input={(event) => (editName = event.target.value)}
                      required
                      on:keydown={(event) => {
                        if (event.key === 'Escape') cancelEdit();
                      }}
                    />
                    <label for="merchant-category-{merchant.id}">Category</label
                    >
                    <CategoryPicker
                      id="merchant-category-{merchant.id}"
                      label="Merchant category"
                      noneLabel="No category"
                      value={editCategoryId}
                      on:change={(event) => (editCategoryId = event.detail)}
                    />
                  </div>
                  <div class="merchant-edit-actions">
                    <Button
                      prominence="urgent"
                      on:click={() => handleDelete(merchant.id)}>Delete</Button
                    >
                    <Button prominence="secondary" on:click={cancelEdit}
                      >Cancel</Button
                    >
                    <Button type="submit" prominence="primary">Save</Button>
                  </div>
                </form>
              {:else}
                <!-- Display mode -->
                <div class="card-row">
                  <input
                    type="checkbox"
                    aria-label="Select {merchant.name} for merging"
                    checked={checkedIds.includes(merchant.id)}
                    on:change={() => toggleChecked(merchant.id)}
                  />
                  <span class="swatch" style="background:{merchant.color}"
                  ></span>
                  <div class="card-main">
                    <button
                      class="link"
                      title="Show transactions"
                      on:click={() => drillDown({ merchantId: merchant.id })}
                    >
                      {merchant.name}
                    </button>
                    <span class="card-spend muted">
                      {usd(spendForMerchant(merchant.id, $reportTxs))} spent
                    </span>
                    {#if categoryNames.has(merchant.categoryId)}
                      <span
                        class="tag"
                        style="--dot:{categoryColors.get(merchant.categoryId)}"
                      >
                        {categoryNames.get(merchant.categoryId)}
                      </span>
                    {/if}
                  </div>
                  <div class="card-side">
                    <div class="card-actions">
                      <Button on:click={() => startEdit(merchant)}>Edit</Button>
                    </div>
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
