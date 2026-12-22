<script>
  import {
    recurring,
    merchants,
    transactions,
    saveRecurringItem,
    removeRecurringItem,
    drillDown,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { FREQUENCIES, monthlyAmount } from '../../lib/recurring.js';

  // Saved items ignore the sidebar filters: a bill is still due when filtered out
  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: confirmed = $recurring
    .filter((item) => item.status === 'confirmed')
    .toSorted((a, b) => monthlyAmount(b) - monthlyAmount(a));
  $: total = confirmed.reduce((sum, item) => sum + monthlyAmount(item), 0);
  $: lastCharges = latestCharges($transactions);

  function latestCharges(txs) {
    const latest = new Map();
    for (const tx of txs) {
      if (tx.type === 'CREDIT') continue;
      const known = latest.get(tx.merchantId);
      if (!known || new Date(tx.date) > new Date(known)) {
        latest.set(tx.merchantId, tx.date);
      }
    }
    return latest;
  }

  function setAmount(item, event) {
    const amount = Number(event.target.value);
    if (amount > 0) saveRecurringItem({ ...item, amount });
    else event.target.value = item.amount.toFixed(2);
  }
</script>

<section>
  <h3>Confirmed bills: {usd(total)} per month</h3>
  {#if confirmed.length === 0}
    <p class="muted">Confirm a suggestion below to start your list.</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Merchant</th><th>Amount</th><th>Frequency</th>
          <th>Per month</th><th>Last charge</th><th></th>
        </tr>
      </thead>
      <tbody>
        {#each confirmed as item (item.id)}
          {@const name = names.get(item.merchantId)}
          <tr>
            <td>
              <button
                class="link"
                on:click={() => drillDown({ merchantId: item.merchantId })}
              >
                {name}
              </button>
            </td>
            <td>
              <input
                type="number"
                min="0.01"
                step="0.01"
                aria-label="Amount for {name}"
                value={item.amount.toFixed(2)}
                on:change={(event) => setAmount(item, event)}
              />
            </td>
            <td>
              <select
                aria-label="Frequency for {name}"
                value={item.frequency}
                on:change={(event) =>
                  saveRecurringItem({
                    ...item,
                    frequency: event.target.value,
                  })}
              >
                {#each FREQUENCIES as frequency (frequency.key)}
                  <option value={frequency.key}>{frequency.label}</option>
                {/each}
              </select>
            </td>
            <td>{usd(monthlyAmount(item))}</td>
            <td class="muted">{lastCharges.get(item.merchantId) ?? '—'}</td>
            <td>
              <button
                class="action"
                on:click={() => removeRecurringItem(item.id)}
              >
                Remove
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--font-mono);
    font-size: 0.9rem;
  }
  th,
  td {
    padding: var(--s2) var(--s3);
    text-align: left;
    border-bottom: 1px solid var(--paper-rule);
  }
  input,
  select {
    font-family: var(--font-mono);
    padding: var(--s1) var(--s2);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }
  input {
    width: 100px;
  }
  .link {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    cursor: pointer;
  }
  .action {
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: transparent;
    font: inherit;
    cursor: pointer;
  }
</style>
