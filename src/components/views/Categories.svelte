<script>
  import {
    categories,
    effectiveTags,
    reportTxs,
    merchants,
    directTags,
    addCategory,
    removeCategory,
    updateCategory,
    drillDown,
  } from '../../stores/data.js';
  import { usd, generateRandomColor } from '../../lib/format.js';
  import SpendingByCategory from '../charts/SpendingByCategory.svelte';

  let name = '';
  let color = generateRandomColor();
  let editingId = null;

  async function create() {
    if (!name.trim()) return;
    await addCategory(name.trim(), color);
    name = '';
    color = generateRandomColor(); // Reset color after adding
    editingId = null;
  }

  async function saveCategory() {
    if (!editingId) return;
    await updateCategory(editingId, name.trim(), color);
    editingId = null;
  }

  async function cancelEdit() {
    editingId = null;
  }

  async function confirmRemove(category) {
    const tagged = $directTags.filter(
      (t) => t.categoryId === category.id
    ).length;
    const linked = $merchants.filter(
      (m) => m.categoryId === category.id
    ).length;
    const message = `Remove category "${category.name}"? This can't be undone. It is set directly on ${tagged} transaction(s) and assigned to ${linked} merchant(s).`;
    if (confirm(message)) await removeCategory(category.id);
  }

  function spendForCategory(catId, $tags, $txs) {
    const taggedIds = new Set(
      $tags.filter((t) => t.categoryId === catId).map((t) => t.txId)
    );
    return $txs
      .filter((tx) => taggedIds.has(tx.id) && tx.type === 'DEBIT')
      .reduce((s, tx) => s + tx.amount, 0);
  }
</script>

<div class="categories">
  <h2>Categories</h2>

  <form class="create-form" on:submit|preventDefault={create}>
    <input bind:value={name} placeholder="Category name…" class="name-input" />
    <label class="color-wrap">
      <input type="color" bind:value={color} />
      <span class="muted">Color</span>
    </label>
    <button type="submit" class="primary">Add</button>
  </form>

  <div class="layout">
    <div class="chart">
      <h3>By Category</h3>
      <SpendingByCategory
        txs={$reportTxs}
        cats={$categories}
        tags={$effectiveTags}
      />
    </div>

    <div class="cat-list">
      {#each $categories as cat (cat.id)}
        {#if editingId === cat.id}
          <div class="cat-row edit-mode">
            <input
              bind:value={name}
              placeholder="Category name..."
              class="name-input"
            />
            <label class="color-wrap">
              <input type="color" bind:value={color} />
              <span class="muted">Color</span>
            </label>
            <button class="primary" on:click={saveCategory}>Save</button>
            <button class="secondary" on:click={cancelEdit}>Cancel</button>
          </div>
        {:else}
          <div class="cat-row">
            <span class="swatch" style="background:{cat.color}"></span>
            <span class="cat-name">
              <button
                class="link"
                title="Show transactions"
                on:click={() => drillDown({ categoryId: cat.id })}
              >
                {cat.name}
              </button>
            </span>
            <span class="cat-spend muted"
              >{usd(spendForCategory(cat.id, $effectiveTags, $reportTxs))} spent</span
            >
            <button
              class="edit"
              on:click={() => {
                editingId = cat.id;
                name = cat.name;
                color = cat.color;
              }}>Edit</button
            >
            <button class="del" on:click={() => confirmRemove(cat)}
              >Remove</button
            >
          </div>
        {/if}
      {:else}
        <p class="muted empty">No categories yet. Create one above.</p>
      {/each}
    </div>
  </div>
</div>
