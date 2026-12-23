<script>
  import {
    sortedTxs,
    sortColumn,
    sortDirection,
    categories,
    merchants,
    directTags,
    setTransfer,
    accounts,
    effectiveTags,
    searchQuery,
    tagTx,
    untagTx,
    reassignMerchant,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { direction } from '../../lib/transfers.js';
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
    await (isTagged(txId, catId, $tags) ? untagTx(txId) : tagTx(txId, catId));
  }

  // Toggle sort - updates store directly to ensure reactivity works everywhere
  function toggleSort(column) {
    if ($sortColumn === column) {
      $sortDirection = $sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      $sortColumn = column;
      $sortDirection = 'asc';
    }

    // Force reactivity by calling set() on the stores (needed for non-event handlers)
    sortColumn.set($sortColumn);
    sortDirection.set($sortDirection);
  }

  async function handleMerchantChange(txId, merchantId) {
    await reassignMerchant(txId, merchantId);
  }
  // What the rules decided, shown only while they are in charge
  function automaticHint(tx) {
    if (tx.transferOverride !== undefined) return '';
    return tx.type === 'TRANSFER' ? ' (is a transfer)' : ' (not a transfer)';
  }
</script>

<div class="transactions">
  <header>
    <h2>Transactions</h2>

    <div class="toolbar">
      <input
        class="search"
        type="search"
        placeholder="Search descriptions…"
        bind:value={$searchQuery}
      />

      <BulkActions />
    </div>
  </header>

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th on:click={() => toggleSort('date')}
            >Date {#if $sortColumn === 'date' && $sortDirection === 'asc'}↑{/if}
            {#if $sortColumn === 'date' && $sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('description')}
            >Description {#if $sortColumn === 'description' && $sortDirection === 'asc'}↑{/if}
            {#if $sortColumn === 'description' && $sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('amount')}
            >Amount {#if $sortColumn === 'amount' && $sortDirection === 'asc'}↑{/if}
            {#if $sortColumn === 'amount' && $sortDirection === 'desc'}↓{/if}</th
          >
          <th>Balance</th>
          <th on:click={() => toggleSort('merchant')}
            >Merchant {#if $sortColumn === 'merchant' && $sortDirection === 'asc'}↑{/if}
            {#if $sortColumn === 'merchant' && $sortDirection === 'desc'}↓{/if}</th
          >
          <th on:click={() => toggleSort('tags')}
            >Category {#if $sortColumn === 'tags' && $sortDirection === 'asc'}↑{/if}
            {#if $sortColumn === 'tags' && $sortDirection === 'desc'}↓{/if}</th
          >
        </tr>
      </thead>
      <tbody>
        {#each $sortedTxs as tx (tx.id)}
          {@const txCats = getCatsForTx(tx.id, $effectiveTags, $categories)}
          {@const txMerchant = $merchants.find((m) => m.id === tx.merchantId)}
          <tr
            class:selected={selectedTx === tx.id}
            on:click={() => (selectedTx = selectedTx === tx.id ? null : tx.id)}
          >
            <td class="date muted">{tx.date}</td>
            <td class="desc" title={tx.description}>
              <!-- The click reaches the row, which opens the full text -->
              <button class="desc-toggle" aria-expanded={selectedTx === tx.id}>
                {tx.description}
              </button>
              {#if $accounts.length > 1}
                <div class="muted">
                  {$accounts.find((a) => a.id === tx.accountId)?.name}
                </div>
              {/if}
            </td>
            <td
              class="r"
              class:debit={tx.type === 'DEBIT'}
              class:muted={tx.type === 'TRANSFER'}
              class:credit={tx.type === 'CREDIT'}
            >
              {direction(tx) === 'DEBIT' ? '−' : '+'}{usd(tx.amount)}
              {#if tx.type === 'TRANSFER'}
                <div class="transfer-label">transfer</div>
              {/if}
            </td>
            <td class="r muted">{usd(tx.balance)}</td>
            <td class="merchant-cell">
              {#if txMerchant}
                <span
                  class="merchant-tag"
                  style="background-color:{txMerchant.color}"
                >
                  {txMerchant.name}
                </span>
              {:else}
                <span class="muted">—</span>
              {/if}
            </td>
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
              <td colspan="7">
                <div class="detail">
                  <p class="full-desc">{tx.description}</p>

                  <p class="muted" style="margin-bottom: var(--s3)">
                    Assign merchant:
                  </p>
                  <div class="merchant-select">
                    <select
                      value={tx.merchantId || ''}
                      on:change={(event) => {
                        const merchantId = event.target.value
                          ? Number.parseInt(event.target.value, 10)
                          : null;
                        handleMerchantChange(tx.id, merchantId);
                      }}
                    >
                      <option value="">Unassigned</option>
                      {#each $merchants.toSorted((a, b) => a.name > b.name) as merchant (merchant.id)}
                        <option value={merchant.id}>{merchant.name}</option>
                      {/each}
                    </select>
                  </div>

                  <label class="muted transfer-choice">
                    Transfer:
                    <select
                      value={String(tx.transferOverride ?? 'auto')}
                      on:change={(event) => {
                        const { value } = event.target;
                        setTransfer(
                          tx.id,
                          value === 'auto' ? null : value === 'true'
                        );
                      }}
                    >
                      <option value="auto">
                        Automatic{automaticHint(tx)}
                      </option>
                      <option value="true">Transfer</option>
                      <option value="false">Not a transfer</option>
                    </select>
                  </label>

                  <p
                    class="muted"
                    style="margin-top: var(--s4); margin-bottom: var(--s3)"
                  >
                    Assign category:
                  </p>
                  <div class="cat-toggles">
                    {#each $categories as cat (cat.id)}
                      {@const inherited =
                        txMerchant?.categoryId === cat.id &&
                        !$directTags.some((t) => t.txId === tx.id)}
                      <button
                        class="cat-btn"
                        class:on={inherited ||
                          isTagged(tx.id, cat.id, $directTags)}
                        disabled={inherited}
                        title={inherited
                          ? `Set by merchant ${txMerchant.name}`
                          : undefined}
                        style="--c:{cat.color}"
                        on:click|stopPropagation={() =>
                          toggleTag(tx.id, cat.id, $directTags)}
                      >
                        {cat.name}{inherited ? ' (from merchant)' : ''}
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
  header {
    display: flex;
    justify-content: space-between;
    gap: var(--s5);
  }
  .toolbar {
    display: flex;
    align-items: flex-start;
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
  .desc-toggle {
    display: block;
    width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .full-desc {
    /* The row can be wider than the window, so wrap to what's visible */
    max-width: min(50ch, calc(100vw - 340px));
    overflow-wrap: anywhere;
    margin-bottom: var(--s3);
  }
  .desc {
    max-width: 380px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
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

  .merchant-cell {
    min-width: 120px;
  }

  .merchant-tag {
    display: inline-block;
    padding: 2px 8px;
    border-radius: var(--radius);
    color: white;
    font-size: 10px;
    font-weight: 500;
  }

  .detail-row td {
    background: #eee9df;
  }
  .detail {
    padding: var(--s3);
  }

  .merchant-select select {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    font-size: 12px;
    background: white;
    color: var(--ink);
    cursor: pointer;
  }

  .merchant-select select:focus {
    outline: none;
    border-color: var(--ink-muted);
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
  .cat-btn:disabled {
    cursor: default;
  }
  .transfer-choice {
    display: block;
    margin-top: var(--s4);
  }
  .transfer-label {
    font-size: 10px;
  }
  .cat-btn.on {
    background: var(--c);
    color: white;
  }
</style>
