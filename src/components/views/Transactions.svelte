<script>
  import {
    sortedTxs,
    sortColumn,
    sortDirection,
    topLevelCategories,
    subcategories,
    merchants,
    directTags,
    setTransfer,
    accounts,
    effectiveTags,
    searchQuery,
    tagTx,
    untagTx,
    reassignMerchant,
    addMerchant,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { direction } from '../../lib/transfers.js';
  import BulkActions from '../ui/BulkActions.svelte';
  import Combobox from '../ui/Combobox.svelte';

  let selectedTx = null;

  function getCatsForTx(txId, $tags, $cats) {
    const catIds = new Set(
      $tags.filter((t) => t.txId === txId).map((t) => t.categoryId)
    );
    return $cats.filter((c) => catIds.has(c.id));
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

  // What the rules decided, shown only while they are in charge
  function automaticHint(tx) {
    if (tx.transferOverride !== undefined) return '';
    return tx.type === 'TRANSFER' ? ' (is a transfer)' : ' (not a transfer)';
  }

  function categoryNoneLabel(direct, merchant) {
    if (!direct) return '';
    return merchant?.categoryId ? 'Use the merchant’s category' : 'No category';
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
    <table class="tx-table">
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
          <th class="balance-col">Balance</th>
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
          {@const txCats = getCatsForTx(tx.id, $effectiveTags, $subcategories)}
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
              data-cell="amount"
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
            <td class="r muted balance-col">{usd(tx.balance)}</td>
            <td class="merchant-cell">
              {#if txMerchant}
                <span class="merchant-tag" style="--dot:{txMerchant.color}">
                  {txMerchant.name}
                </span>
              {:else}
                <span class="muted">—</span>
              {/if}
            </td>
            <td class="cats">
              <div class="tag-cell">
                {#each txCats as cat (cat.id)}
                  <span class="tag" style="--dot:{cat.color}">{cat.name}</span>
                {/each}
              </div>
            </td>
          </tr>

          {#if selectedTx === tx.id}
            {@const direct = $directTags.find((t) => t.txId === tx.id)}
            <tr class="detail-row">
              <td colspan="7">
                <div class="detail">
                  <p class="full-desc">{tx.description}</p>

                  <div class="assign">
                    <div class="field">
                      <label for="merchant-{tx.id}">Merchant</label>
                      <Combobox
                        id="merchant-{tx.id}"
                        label="Merchant"
                        noneLabel="Unassigned"
                        items={$merchants}
                        value={tx.merchantId ?? null}
                        create={(name) => addMerchant(name)}
                        on:change={(event) =>
                          reassignMerchant(tx.id, event.detail)}
                      />
                    </div>
                    <div class="field">
                      <label for="category-{tx.id}">Category</label>
                      <Combobox
                        id="category-{tx.id}"
                        label="Category"
                        noneLabel={categoryNoneLabel(direct, txMerchant)}
                        items={$subcategories}
                        groups={$topLevelCategories}
                        value={direct?.categoryId ??
                          txMerchant?.categoryId ??
                          null}
                        on:change={(event) =>
                          event.detail === null
                            ? untagTx(tx.id)
                            : tagTx(tx.id, event.detail)}
                      />
                      {#if !direct && txMerchant?.categoryId}
                        <span class="muted">From {txMerchant.name}</span>
                      {/if}
                    </div>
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
                </div>
              </td>
            </tr>
          {/if}
        {/each}
      </tbody>
    </table>
  </div>
</div>
