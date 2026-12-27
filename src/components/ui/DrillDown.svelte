<script>
  import { onMount } from 'svelte';
  import {
    drill,
    filteredTxs,
    effectiveTags,
    merchants,
    categories,
    includeTransfers,
    openInTransactions,
  } from '../../stores/data.js';
  import { usd, monthName } from '../../lib/format.js';
  import { countable, direction } from '../../lib/transfers.js';

  export let target; // { merchantId?, categoryId?, month? }

  let dialog;
  onMount(() => dialog.showModal());

  // The clicked item narrows whatever the sidebar filters already show
  $: tagged = new Set(
    $effectiveTags
      .filter((t) => t.categoryId === target.categoryId)
      .map((t) => t.txId)
  );
  $: txs = $filteredTxs
    .filter(
      (tx) =>
        (!target.merchantId || tx.merchantId === target.merchantId) &&
        (!target.categoryId || tagged.has(tx.id)) &&
        (!target.month || tx.month === target.month)
    )
    .toSorted((a, b) => new Date(b.date) - new Date(a.date));
  $: spent = countable(txs, $includeTransfers)
    .filter((tx) => tx.type === 'DEBIT')
    .reduce((sum, tx) => sum + tx.amount, 0);
  $: title =
    $merchants.find((m) => m.id === target.merchantId)?.name ??
    $categories.find((c) => c.id === target.categoryId)?.name ??
    monthName(target.month);

  const close = () => drill.set(null);
</script>

<!-- A click on the dialog itself is a click on the backdrop. Escape also closes. -->
<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
<dialog
  bind:this={dialog}
  class="drill"
  aria-labelledby="drill-title"
  on:close={close}
  on:click|self={close}
>
  <div class="drill-body">
    <header>
      <div>
        <h2 id="drill-title">{title}</h2>
        <p class="muted">
          {txs.length}
          {txs.length === 1 ? 'transaction' : 'transactions'}, {usd(spent)} spent
        </p>
      </div>
      <button on:click={close}>Close</button>
    </header>

    <ul>
      {#each txs as tx (tx.id)}
        <li>
          <span class="muted">{tx.date}</span>
          <span class="drill-desc">{tx.description}</span>
          <span class="amount {tx.type.toLowerCase()}">
            {direction(tx) === 'DEBIT' ? '−' : '+'}{usd(tx.amount)}
          </span>
        </li>
      {:else}
        <li class="muted">No transactions match the current filters.</li>
      {/each}
    </ul>

    <footer>
      <button class="link" on:click={() => openInTransactions(target)}>
        Open in Transactions
      </button>
    </footer>
  </div>
</dialog>
