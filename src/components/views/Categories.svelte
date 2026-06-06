<script>
  import {
    categories,
    tags,
    filteredTxs,
    addCategory,
    removeCategory,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';

  let name = '';
  let color = generateRandomColor();

  function generateRandomColor() {
    return (
      '#' +
      // eslint-disable-next-line sonarjs/pseudo-random
      Math.floor(Math.random() * 16_777_215)
        .toString(16)
        .padStart(6, '0')
    );
  }

  async function create() {
    if (!name.trim()) return;
    await addCategory(name.trim(), color);
    name = '';
    color = generateRandomColor(); // Reset color after adding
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

  <div class="cat-list">
    {#each $categories as cat (cat.id)}
      <div class="cat-row">
        <span class="swatch" style="background:{cat.color}"></span>
        <span class="cat-name">{cat.name}</span>
        <span class="cat-spend muted"
          >{usd(spendForCategory(cat.id, $tags, $filteredTxs))} spent</span
        >
        <button class="del" on:click={() => removeCategory(cat.id)}
          >Remove</button
        >
      </div>
    {/each}
    {#if $categories.length === 0}
      <p class="muted empty">No categories yet. Create one above.</p>
    {/if}
  </div>
</div>

<style>
  .categories {
    display: flex;
    flex-direction: column;
    gap: var(--s5);
    max-width: 600px;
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
  .empty {
    padding: var(--s4);
    font-size: 12px;
  }
</style>
