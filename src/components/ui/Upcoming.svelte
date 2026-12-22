<script>
  import { recurring, merchants, transactions } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { dueDates, latestCharges } from '../../lib/recurring.js';

  let days = 30;

  const sum = (list) => list.reduce((total, row) => total + row.amount, 0);

  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: rows = upcoming($recurring, latestCharges($transactions), days);
  $: bills = sum(rows.filter((row) => !row.income));
  $: income = sum(rows.filter((row) => row.income));

  function upcoming(items, latest, span) {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(to.getDate() + span);

    return items
      .filter((item) => item.status === 'confirmed')
      .flatMap((item) => {
        const kind = item.kind ?? 'bill';
        const last = latest[kind].get(item.merchantId);
        return dueDates(item, last, from, to).map((date) => ({
          key: `${item.id}-${date.getTime()}`,
          date,
          name: names.get(item.merchantId) ?? item.name,
          amount: item.amount,
          income: kind === 'income',
        }));
      })
      .toSorted((a, b) => a.date - b.date);
  }
</script>

<section>
  <h3>Upcoming</h3>
  <label>
    Show the next
    <select bind:value={days}>
      <option value={30}>30 days</option>
      <option value={60}>60 days</option>
    </select>
  </label>

  <p class="totals">
    Income <span class="credit">{usd(income)}</span> · Bills
    <span class="debit">{usd(bills)}</span> · Left over
    <strong>{usd(income - bills)}</strong>
  </p>

  {#if rows.length === 0}
    <p class="muted">Nothing due. Confirm a suggestion or add an item.</p>
  {:else}
    <table>
      <tbody>
        {#each rows as row (row.key)}
          <tr>
            <td>
              {row.date.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </td>
            <td>{row.name}</td>
            <td class="amount {row.income ? 'credit' : 'debit'}">
              {row.income ? '+' : '−'}{usd(row.amount)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style>
  section {
    font-family: var(--font-mono);
    font-size: 0.9rem;
  }
  .totals {
    margin: var(--s3) 0;
  }
  table {
    width: 100%;
    max-width: 640px;
    border-collapse: collapse;
  }
  td {
    padding: var(--s2) var(--s3);
    border-bottom: 1px solid var(--paper-rule);
  }
  .amount {
    text-align: right;
  }
</style>
