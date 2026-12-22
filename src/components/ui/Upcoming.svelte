<script>
  import {
    recurring,
    merchants,
    transactions,
    accounts,
    filterAccounts,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { dueDates, latestCharges } from '../../lib/recurring.js';
  import { latestBalances } from '../../lib/forecast.js';

  let days = 30;
  let entered = null; // a combined balance typed by the user, as of today

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sum = (list) => list.reduce((total, row) => total + row.amount, 0);

  // A typed balance belongs to one selection of accounts
  $: clearEntered($filterAccounts);
  function clearEntered(selection) {
    if (selection) entered = null;
  }

  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: selected = $accounts.filter(
    (a) => $filterAccounts.length === 0 || $filterAccounts.includes(a.id)
  );
  // Only checking accounts hold cash. Card charges don't move the balance.
  $: cash = selected.filter((a) => a.kind === 'checking');
  $: statements = latestBalances($transactions);
  $: known = cash.map((a) => statements.get(a.id)).filter(Boolean);
  $: override = typeof entered === 'number';
  $: statementTotal = known.reduce((total, s) => total + s.amount, 0);
  $: opening = override ? entered : statementTotal;
  $: oldest = known.toSorted((a, b) => a.date - b.date)[0]?.date;
  $: stale = oldest && today - oldest > 45 * 86_400_000;
  $: all = upcoming(
    $recurring,
    latestCharges($transactions),
    days,
    selected,
    statements,
    override
  );
  $: projected = withBalance(all, opening);
  // Totals cover today onward; earlier rows only feed the balance
  $: rows = projected.filter((row) => row.date >= today);
  $: bills = sum(rows.filter((row) => row.kind === 'bill'));
  $: income = sum(rows.filter((row) => row.kind === 'income'));
  $: low = cash.length > 0 ? lowest(projected) : null;

  function dayAfter(date) {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return next < today ? next : today;
  }

  function withBalance(list, start) {
    let balance = start;
    return list.map((row) => {
      if (!row.cash) return { ...row, balance: null };
      balance += row.kind === 'income' ? row.amount : -row.amount;
      return { ...row, balance };
    });
  }

  // Lowest point before the next income, or across the window without one
  function lowest(list) {
    const payday = list.findIndex(
      (row) => row.cash && row.kind === 'income' && row.date >= today
    );
    const before = payday === -1 ? list : list.slice(0, payday);
    let low = null;
    for (const row of before.filter((row) => row.cash)) {
      if (!low || row.balance < low.balance) low = row;
    }
    return low;
  }

  function upcoming(items, latest, span, shown, balances, typed) {
    const to = new Date(today);
    to.setDate(to.getDate() + span);

    return items
      .filter((item) => item.status === 'confirmed')
      .flatMap((item) => {
        const kind = item.kind ?? 'bill';
        // A merchant item belongs to wherever it was last charged
        const accountId = item.merchantId
          ? latest.account.get(item.merchantId)
          : item.accountId;
        const account = shown.find((a) => a.id === accountId);
        if (!account) return [];

        const isCash = account.kind === 'checking';
        const statement = balances.get(accountId);
        // Include what was expected since this account's statement
        const from =
          isCash && statement && !typed ? dayAfter(statement.date) : today;
        const dated = latest[kind === 'income' ? 'income' : 'bill'];
        return dueDates(item, dated.get(item.merchantId), from, to).map(
          (date) => ({
            key: `${item.id}-${date.getTime()}`,
            date,
            name: names.get(item.merchantId) ?? item.name,
            amount: item.amount,
            account: account.name,
            cash: isCash,
            kind,
          })
        );
      })
      .toSorted(
        (a, b) =>
          a.date - b.date || (a.kind === 'income') - (b.kind === 'income')
      );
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

  {#if cash.length === 0}
    <p class="muted">
      No checking account is selected, so there is no balance to project.
    </p>
  {:else}
    <p>
      <label>
        Starting balance
        <input
          type="number"
          step="0.01"
          bind:value={entered}
          placeholder={statementTotal.toFixed(2)}
        />
      </label>
      <span class="muted">
        {#if override}
          your figure, as of today
        {:else}
          {cash.map((a) => a.name).join(' + ')}, from the latest statements
        {/if}
      </span>
    </p>
    {#if stale && !override}
      <p class="debit">
        A statement is over 45 days old. Import a newer one or enter your
        balance.
      </p>
    {/if}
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
          <th>Date</th><th>Item</th><th>Account</th><th class="amount"
            >Amount</th
          >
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
            <td class="muted">{row.account}</td>
            <td class="amount {row.kind === 'income' ? 'credit' : 'debit'}">
              {row.kind === 'income' ? '+' : '−'}{usd(row.amount)}
            </td>
            <td
              class="amount"
              class:debit={row.balance !== null && row.balance < 0}
            >
              {row.balance === null ? 'on card' : usd(row.balance)}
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
