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
    <button type="submit" class="btn-primary">Add</button>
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
            <button class="btn-primary" on:click={saveCategory}>Save</button>
            <button class="btn-secondary" on:click={cancelEdit}>Cancel</button>
          </div>
        {:else}
          <div class="cat-row">
            <span class="swatch" style="background:{cat.color}"></span>
            <span class="cat-name">{cat.name}</span>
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

<style>
  .categories {
    display: flex;
    flex-direction: column;
    gap: var(--s5);
    max-width: 1200px;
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

    .cat-list {
      grid-area: 1 / 1;
    }

    .chart {
      grid-area: 1 / 2;
      position: sticky;
      top: 0;
    }
  }

  .cat-row.edit-mode {
    flex-wrap: wrap;
  }

  h2 {
    font-size: 2rem;
  }

  .create-form {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper-warm);
  }
  .name-input {
    flex: 1;
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    background: var(--paper);
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink);
    border-radius: var(--radius);
    outline: none;
  }
  .name-input:focus {
    border-color: var(--ink-muted);
  }
  .color-wrap {
    display: flex;
    align-items: center;
    gap: var(--s2);
    cursor: pointer;
    font-size: 11px;
  }
  .color-wrap input[type='color'] {
    width: 28px;
    height: 28px;
    border: none;
    background: none;
    cursor: pointer;
  }
  .btn-primary {
    padding: var(--s2) var(--s4);
    background: var(--ink);
    color: var(--paper);
    border: none;
    font-family: var(--font-mono);
    font-size: 12px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .btn-primary:hover {
    opacity: 0.85;
  }

  .btn-secondary {
    padding: var(--s2) var(--s4);
    background: transparent;
    color: var(--ink);
    border: 1px solid var(--rule);
    font-family: var(--font-mono);
    font-size: 12px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .btn-secondary:hover {
    background: var(--paper-warm);
  }

  .cat-list {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .cat-row {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }
  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .cat-name {
    flex: 1;
  }
  .cat-spend {
    font-size: 11px;
  }
  .del {
    padding: 2px var(--s3);
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--accent-debit);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .del:hover {
    background: #fdf0ed;
  }

  .edit {
    padding: 2px var(--s3);
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--accent-credit);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .edit:hover {
    background: var(--paper-warm);
  }

  .empty {
    padding: var(--s4);
    font-size: 12px;
  }
</style>
