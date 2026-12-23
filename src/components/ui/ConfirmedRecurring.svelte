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
  import {
    FREQUENCIES,
    monthlyAmount,
    dueDates,
    latestCharges,
  } from '../../lib/recurring.js';

  // Saved items ignore the sidebar filters: a bill is still due when filtered out
  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: confirmed = $recurring
    .filter((item) => item.status === 'confirmed')
    .toSorted((a, b) => monthlyAmount(b) - monthlyAmount(a));
  $: bills = confirmed.filter((item) => (item.kind ?? 'bill') === 'bill');
  $: total = bills.reduce((sum, item) => sum + monthlyAmount(item), 0);
  $: latest = latestCharges($transactions);

  const lastCharge = (item, dates) =>
    dates[item.kind === 'income' ? 'income' : 'bill'].get(item.merchantId);

  function nextDate(item, dates) {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(from.getFullYear() + 3, 0, 1);
    const [next] = dueDates(item, lastCharge(item, dates), from, to);
    // en-CA formats as YYYY-MM-DD, which date inputs expect
    return next?.toLocaleDateString('en-CA') ?? '';
  }

  function setDate(item, event) {
    if (event.target.value) {
      saveRecurringItem({ ...item, dueDate: event.target.value });
    }
  }

  function setAmount(item, event) {
    const amount = Number(event.target.value);
    if (amount > 0) saveRecurringItem({ ...item, amount });
    else event.target.value = item.amount.toFixed(2);
  }
</script>

<section>
  <h3>Confirmed items · bills {usd(total)} per month</h3>
  {#if confirmed.length === 0}
    <p class="muted">Confirm a suggestion below to start your list.</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Merchant</th><th>Amount</th><th>Frequency</th>
          <th>Per month</th><th>Next date</th><th>Last seen</th><th></th>
        </tr>
      </thead>
      <tbody>
        {#each confirmed as item (item.id)}
          {@const name = names.get(item.merchantId) ?? item.name}
          <tr>
            <td>
              {#if item.merchantId}
                <button
                  class="link"
                  on:click={() => drillDown({ merchantId: item.merchantId })}
                >
                  {name}
                </button>
              {:else}
                {name}
              {/if}
              {#if item.kind === 'payment'}<span class="muted"
                  >(card payment)</span
                >{/if}
              {#if item.kind === 'income'}<span class="muted">(income)</span
                >{/if}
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
            <td class="amount">{usd(monthlyAmount(item))}</td>
            <td>
              <input
                class="date"
                type="date"
                aria-label="Next date for {name}"
                value={nextDate(item, latest)}
                on:change={(event) => setDate(item, event)}
              />
            </td>
            <td class="muted">{lastCharge(item, latest) ?? '—'}</td>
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
  input.date {
    width: 150px;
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
