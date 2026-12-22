<script>
  import { recurring, merchants, transactions } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { dueDates, latestCharges } from '../../lib/recurring.js';
  import { latestBalance } from '../../lib/forecast.js';

  let days = 30;
  let entered = null; // a balance typed by the user, taken as of today

  const sum = (list) => list.reduce((total, row) => total + row.amount, 0);

  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  $: statement = latestBalance($transactions);
  $: override = typeof entered === 'number';
  $: opening = override ? entered : (statement?.amount ?? 0);
  // From a statement balance, include items expected since the statement
  $: from = override || !statement ? today : dayAfter(statement.date, today);
  $: all = upcoming($recurring, latestCharges($transactions), days, from);
  $: projected = withBalance(all, opening);
  // Totals cover today onward; earlier rows only feed the balance
  $: rows = projected.filter((row) => row.date >= today);
  $: bills = sum(rows.filter((row) => !row.income));
  $: income = sum(rows.filter((row) => row.income));
  $: low = lowest(projected);
  $: stale = statement && today - statement.date > 45 * 86_400_000;

  function dayAfter(date, limit) {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return next < limit ? next : limit;
  }

  function withBalance(list, start) {
    let balance = start;
    return list.map((row) => {
      balance += row.income ? row.amount : -row.amount;
      return { ...row, balance };
    });
  }

  // Lowest point before the next income, or across the window without one
  function lowest(list) {
    const payday = list.findIndex((row) => row.income && row.date >= today);
    const before = payday === -1 ? list : list.slice(0, payday);
    let low = null;
    for (const row of before) {
      if (!low || row.balance < low.balance) low = row;
    }
    return low;
  }

  function upcoming(items, latest, span, from) {
    const to = new Date(today);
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
      .toSorted((a, b) => a.date - b.date || a.income - b.income);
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

  <p>
    <label>
      Starting balance
      <input
        type="number"
        step="0.01"
        bind:value={entered}
        placeholder={statement?.amount.toFixed(2) ?? '0.00'}
      />
    </label>
    <span class="muted">
      {#if override}
        your figure, as of today
      {:else if statement}
        from your statement of {statement.date.toLocaleDateString('en-US')}
      {/if}
    </span>
  </p>
  {#if stale && !override}
    <p class="debit">
      That statement is over 45 days old. Import a newer one or enter your
      balance.
    </p>
  {/if}
  {#if low}
    <p>
      Lowest before your next income: <strong
        class={low.balance < 0 ? 'debit' : ''}>{usd(low.balance)}</strong
      >
      on {low.date.toLocaleDateString('en-US')}
    </p>
  {/if}

  {#if rows.length === 0}
    <p class="muted">Nothing due. Confirm a suggestion or add an item.</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Date</th><th>Item</th><th class="amount">Amount</th>
          <th class="amount">Balance</th>
        </tr>
      </thead>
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
            <td class="amount" class:debit={row.balance < 0}>
              {usd(row.balance)}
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
  input {
    width: 130px;
    font-family: var(--font-mono);
  }
  th {
    text-align: left;
    padding: var(--s2) var(--s3);
  }
  th.amount {
    text-align: right;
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
