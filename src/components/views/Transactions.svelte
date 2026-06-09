<script>
  import {
    filteredTxs,
    categories,
    tags,
    searchQuery,
    tagTx,
    untagTx,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import BulkActions from '../ui/BulkActions.svelte';

  let selectedTx = null;

  function getCatsForTx(txId, $tags, $cats) {
    const catIds = new Set(
      $tags.filter((t) => t.txId === txId).map((t) => t.categoryId)
    );
    return $cats.filter((c) => catIds.has(c.id));
  }

  function isTagged(txId, catId, $tags) {
    return $tags.some((t) => t.txId === txId && t.categoryId === catId);
  }

  async function toggleTag(txId, catId, $tags) {
    await (isTagged(txId, catId, $tags)
      ? untagTx(txId, catId)
      : tagTx(txId, catId));
  }

  // State for sorting
  let sortedColumn = 'date';
  let sortDirection = 'asc';
  let sortedTxs = $filteredTxs;

  // Toggle sort direction for column
  function toggleSort(column) {
    if (sortedColumn === column) {
      sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      sortedColumn = column;
      sortDirection = 'asc';
    }

    // Apply sorting to filtered transactions
    sortedTxs = [...$filteredTxs].toSorted((a, b) => {
      switch (sortedColumn) {
        case 'date': {
          return sortDirection === 'asc'
            ? new Date(a.date) - new Date(b.date)
            : new Date(b.date) - new Date(a.date);
        }
        case 'description': {
          return sortDirection === 'asc'
            ? a.description.localeCompare(b.description)
            : b.description.localeCompare(a.description);
        }
        case 'amount': {
          return sortDirection === 'asc'
            ? a.amount - b.amount
            : b.amount - a.amount;
        }
        case 'category': {
          return sortDirection === 'asc'
            ? a.category.localeCompare(b.category)
            : b.category.localeCompare(a.category);
        }
        case 'merchant': {
          return sortDirection === 'asc'
            ? a.merchant.localeCompare(b.merchant)
            : b.merchant.localeCompare(a.merchant);
        }
        case 'tags': {
          return sortDirection === 'asc'
            ? a.tags.join(',').localeCompare(b.tags.join(','))
            : b.tags.join(',').localeCompare(a.tags.join(','));
        }
      }
    });
  }
</script>

<div class="transactions">
  <div class="toolbar">
    <h2>Transactions</h2>
    <input
      class="search"
      type="search"
      placeholder="Search descriptions…"
      bind:value={$searchQuery}
    />
  </div>

  <BulkActions />

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th on:click={() => toggleSort('date')}
            >Date {#if sortedColumn === 'date' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'date' && sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('description')}
            >Description {#if sortedColumn === 'description' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'description' && sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('amount')}
            >Amount {#if sortedColumn === 'amount' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'amount' && sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('category')}
            >Category {#if sortedColumn === 'category' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'category' && sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('merchant')}
            >Merchant {#if sortedColumn === 'merchant' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'merchant' && sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('tags')}
            >Tags {#if sortedColumn === 'tags' && sortDirection === 'asc'}↑{/if}
            {#if sortedColumn === 'tags' && sortDirection === 'desc'}↓{/if}</th
          >
        </tr>
      </thead>
      <tbody>
        {#each sortedTxs as tx (tx.id)}
          {@const txCats = getCatsForTx(tx.id, $tags, $categories)}
          <tr
            class:selected={selectedTx === tx.id}
            on:click={() => (selectedTx = selectedTx === tx.id ? null : tx.id)}
          >
            <td class="date muted">{tx.date}</td>
            <td class="desc">{tx.description}</td>
            <td>
              <span
                class="badge"
                class:debit={tx.type === 'DEBIT'}
                class:credit={tx.type === 'CREDIT'}
              >
                {tx.type}
              </span>
            </td>
            <td
              class="r"
              class:debit={tx.type === 'DEBIT'}
              class:credit={tx.type === 'CREDIT'}
            >
              {tx.type === 'DEBIT' ? '−' : '+'}{usd(tx.amount)}
            </td>
            <td class="r muted">{usd(tx.balance)}</td>
            <td>
              <div class="tag-cell">
                {#each txCats as cat (cat.id)}
                  <span
                    class="tag"
                    style="border-color:{cat.color};color:{cat.color}"
                    >{cat.name}</span
                  >
                {/each}
              </div>
            </td>
          </tr>

          {#if selectedTx === tx.id}
            <tr class="detail-row">
              <td colspan="6">
                <div class="detail">
                  <p class="muted" style="margin-bottom: var(--s3)">
                    Assign categories:
                  </p>
                  <div class="cat-toggles">
                    {#each $categories as cat (cat.id)}
                      <button
                        class="cat-btn"
                        class:on={isTagged(tx.id, cat.id, $tags)}
                        style="--c:{cat.color}"
                        on:click|stopPropagation={() =>
                          toggleTag(tx.id, cat.id, $tags)}
                      >
                        {cat.name}
                      </button>
                    {/each}
                    {#if $categories.length === 0}
                      <span class="muted"
                        >No categories yet — create some in Categories.</span
                      >
                    {/if}
                  </div>
                </div>
              </td>
            </tr>
          {/if}
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .transactions {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    height: 100%;
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--s5);
  }
  h2 {
    font-size: 2rem;
  }
  .search {
    flex: 1;
    max-width: 340px;
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    background: var(--paper-warm);
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink);
    border-radius: var(--radius);
    outline: none;
  }
  .search:focus {
    border-color: var(--ink-muted);
  }

  .table-wrap {
    overflow-y: auto;
    flex: 1;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    padding: var(--s2) var(--s3);
    text-align: left;
    border-bottom: 1px solid var(--paper-rule);
  }
  th {
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-faint);
    position: sticky;
    top: 0;
    background: var(--paper-warm);
    z-index: 1;
  }
  th:hover {
    background: var(--paper-rule);
  }
  tr:hover td {
    background: var(--paper-warm);
    cursor: pointer;
  }
  tr.selected td {
    background: var(--paper-rule);
  }

  .r {
    text-align: right;
  }
  .date {
    width: 90px;
    font-size: 11px;
  }
  .desc {
    max-width: 380px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
  }

  .badge {
    font-size: 9px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 1px 5px;
    border-radius: var(--radius);
  }
  .badge.debit {
    background: #f5e8e6;
    color: var(--accent-debit);
  }
  .badge.credit {
    background: #e6f0ea;
    color: var(--accent-credit);
  }

  .tag-cell {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .tag {
    font-size: 9px;
    padding: 1px 5px;
    border: 1px solid;
    border-radius: 20px;
  }

  .detail-row td {
    background: #eee9df;
  }
  .detail {
    padding: var(--s3);
  }
  .cat-toggles {
    display: flex;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .cat-btn {
    padding: 3px 10px;
    border: 1px solid var(--c);
    background: transparent;
    color: var(--c);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: 20px;
    transition:
      background 0.15s,
      color 0.15s;
  }
  .cat-btn.on {
    background: var(--c);
    color: white;
  }
</style>
