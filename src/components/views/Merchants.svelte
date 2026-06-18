<script>
  import { merchants, transactions } from '../../stores/data.js';
  import {
    addMerchant,
    updateMerchant,
    removeMerchant,
    spendForMerchant,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import Button from '../ui/Button.svelte';

  let newName = '';
  let newColor = '#2a4a7f';
  let editingId = null;
  let editName = '';
  let editColor = '';

  async function handleAdd() {
    if (!newName.trim()) return;
    await addMerchant(newName.trim(), newColor);
    newName = '';
    newColor = '#2a4a7f';
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') handleAdd();
  }

  function startEdit(merchant) {
    editingId = merchant.id;
    editName = merchant.name;
    editColor = merchant.color;
  }

  async function handleSave() {
    if (!editName.trim()) return;
    await updateMerchant(editingId, editName.trim(), editColor);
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
    <input type="color" bind:value={newColor} />
    <Button on:click={handleAdd} prominence="primary">Add Merchant</Button>
  </div>

  <!-- Merchants list -->
  {#if $merchants.length === 0}
    <p class="muted" style="text-align: center; padding: var(--s5)">
      No merchants yet. Import a CSV to auto-extract merchants, or add one
      manually.
    </p>
  {:else}
    <div class="list">
      {#each $merchants.toSorted((a, b) => a.name > b.name) as merchant (merchant.id)}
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
              <input type="color" bind:value={editColor} />
              <button on:click={handleSave}>Save</button>
              <button on:click={cancelEdit} class="secondary">Cancel</button>
            </div>
          {:else}
            <!-- Display mode -->
            <div class="display-row">
              <div
                class="color-badge"
                style="background-color: {merchant.color}"
              />
              <div class="info">
                <div class="name">{merchant.name}</div>
                <div class="spend">
                  {usd(spendForMerchant(merchant.id, $transactions))}
                </div>
              </div>
              <div class="actions">
                <button on:click={() => startEdit(merchant)} class="edit-btn">
                  Edit
                </button>
                <button
                  on:click={() => handleDelete(merchant.id)}
                  class="delete-btn"
                >
                  Delete
                </button>
              </div>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .container {
    padding: var(--s5);
    max-width: 600px;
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

  .form button {
    padding: var(--s2) var(--s4);
    background: var(--accent-tag);
    color: white;
    border: none;
    border-radius: var(--radius);
    font-family: var(--font-mono);
    cursor: pointer;
    font-weight: 500;
    transition: background 0.2s;
  }

  .form button:hover {
    background: #1f3a5f;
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
