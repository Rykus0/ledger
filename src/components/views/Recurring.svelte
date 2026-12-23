<script>
  import {
    reportTxs,
    merchants,
    summary,
    totalMonths,
    filterYear,
    filterMonth,
    drillDown,
    recurring as savedItems,
    saveRecurringItem,
    removeRecurringItem,
  } from '../../stores/data.js';
  import { usd, monthName } from '../../lib/format.js';
  import { monthlyCost, guessFrequency } from '../../lib/recurring.js';
  import ConfirmedRecurring from '../ui/ConfirmedRecurring.svelte';
  import Upcoming from '../ui/Upcoming.svelte';
  import RecurringAlerts from '../ui/RecurringAlerts.svelte';
  import AddRecurring from '../ui/AddRecurring.svelte';

  let tolerance = 10; // percentage

  // Recurring transaction detection algorithm
  $: recurringList = (() => {
    // Group all debit transactions by merchant
    // Unassigned transactions have no merchant to recur under
    const merchantIds = new Set($merchants.map((m) => m.id));
    const merchantGroups = groupByMerchant(
      $reportTxs.filter(
        (tx) => tx.type === 'DEBIT' && merchantIds.has(tx.merchantId)
      )
    );

    // Identify recurring transactions
    const recurring = [];

    for (const [merchantId, txs] of Object.entries(merchantGroups)) {
      if (txs.length < 2) continue; // Need at least 2 occurrences

      // Group transactions by month to find monthly recurrence
      const monthMap = groupByMonth(txs);

      // Get all unique months
      const months = Object.keys(monthMap);
      if (months.length < 2) continue; // Need at least 2 different months

      // Calculate average amount across all transactions for this merchant
      const avgAmount =
        txs.reduce((sum, tx) => sum + tx.amount, 0) / txs.length;
      const toleranceRange = (avgAmount * tolerance) / 100;

      // Filter transactions within tolerance
      const withinTolerance = txs.filter(
        (tx) => Math.abs(tx.amount - avgAmount) <= toleranceRange
      );

      if (withinTolerance.length < 2) continue; // Need at least 2 within tolerance

      // For monthly recurrence, check if we have at least 2 different months
      const monthsWithinTolerance = new Set();
      for (const tx of withinTolerance) {
        monthsWithinTolerance.add(
          `${tx.year}-${String(tx.month).padStart(2, '0')}`
        );
      }

      if (monthsWithinTolerance.size < 2) continue; // Need at least 2 different months within tolerance

      // Calculate statistics
      const amounts = withinTolerance.map((tx) => tx.amount);
      const minAmount = Math.min(...amounts);
      const maxAmount = Math.max(...amounts);
      const total = amounts.reduce((total, current) => total + current, 0);
      const lastTx = withinTolerance.toSorted(
        (a, b) => new Date(b.date) - new Date(a.date)
      )[0];

      const merchant = $merchants.find(
        (m) => m.id === Number.parseInt(merchantId, 10)
      );

      recurring.push({
        merchantId: merchantId,
        merchant: merchant.name,
        average: avgAmount,
        monthly: monthlyCost(withinTolerance, $filterYear, $filterMonth),
        total,
        min: minAmount,
        max: maxAmount,
        count: withinTolerance.length,
        lastDate: lastTx.date,
        lastAmount: lastTx.amount,
        lastYear: lastTx.year,
        lastMonth: lastTx.month,
      });
    }

    // Sort by total amount descending
    return recurring.toSorted((a, b) => b.total - a.total);
  })();

  // Detected merchants the user hasn't yet confirmed or dismissed
  $: decided = new Set($savedItems.map((item) => item.merchantId));
  $: suggestions = recurringList.filter(
    (item) => !decided.has(Number(item.merchantId))
  );
  $: dismissed = $savedItems.filter((item) => item.status === 'dismissed');
  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: recurringTotalMonthly = suggestions.reduce(
    (sum, item) => sum + item.monthly,
    0
  );

  function decide(item, status) {
    saveRecurringItem({
      merchantId: Number(item.merchantId),
      status,
      amount: item.lastAmount,
      frequency: guessFrequency(item.monthly / item.average),
    });
  }

  // Total monthly income from filtered transactions (excluding transfers)
  $: totalIncomeMonthly = (() =>
    $totalMonths ? $summary.credits / $totalMonths : 0)();

  function groupByMonth(transactions) {
    const monthMap = {};
    for (const tx of transactions) {
      const key = `${tx.year}-${String(tx.month).padStart(2, '0')}`;
      if (!monthMap[key]) {
        monthMap[key] = [];
      }
      monthMap[key].push(tx);
    }
    return monthMap;
  }

  function groupByMerchant(transactions) {
    const merchantGroups = {};

    for (const tx of transactions) {
      const merchantId = tx.merchantId;
      if (!merchantGroups[merchantId]) {
        merchantGroups[merchantId] = [];
      }
      merchantGroups[merchantId].push(tx);
    }

    return merchantGroups;
  }

  function formatDateShort(dateString, year, month) {
    // dateStr is like "1/2/2025", just return month/day for compactness
    return `${monthName(month)} ${dateString.split('/')[1]}`;
  }
</script>

<div class="recurring">
  <header>
    <h2>Recurring Transactions</h2>

    <div class="controls">
      <label for="tolerance">Amount tolerance (%):</label>
      <input
        id="tolerance"
        type="number"
        bind:value={tolerance}
        min="0"
        max="50"
        step="1"
      />
      <span class="tolerance-hint"
        >{tolerance}% allows ±{(
          (tolerance / 100) *
          (recurringList[0]?.average || 100)
        ).toFixed(2)}</span
      >
    </div>

    <div class="card">
      <h3>Unconfirmed suggestions, per month</h3>

      <p>{usd(recurringTotalMonthly)}</p>
    </div>

    <div class="card">
      <h3>Total monthly earning</h3>

      <p style="color: var(--accent-credit); font-weight: 600;">
        {usd(totalIncomeMonthly)}
      </p>
    </div>
  </header>

  <RecurringAlerts />
  <Upcoming />
  <ConfirmedRecurring />
  <AddRecurring />

  <h3>Suggestions</h3>
  {#if suggestions.length === 0}
    <div class="empty">
      <p>No new recurring transactions to review.</p>
      <p class="hint">
        Recurring transactions must appear in at least 2 different months with
        similar amounts.
      </p>
    </div>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Merchant</th>
          <th class="amount">Per charge</th>
          <th class="amount">Per month</th>
          <th class="amount">Range</th>
          <th class="amount">Total</th>
          <th class="count">Count</th>
          <th>Last Occurrence</th>
          <th>Review</th>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td class="amount">
            {usd(recurringTotalMonthly)}
          </td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </thead>
      <tbody>
        {#each suggestions as item (item.merchantId)}
          <tr id={item.merchantId}>
            <td class="merchant" title={item.merchant}>
              <button
                class="link"
                on:click={() =>
                  drillDown({ merchantId: Number(item.merchantId) })}
              >
                {item.merchant}
              </button>
            </td>
            <td class="amount">{usd(item.average)}</td>
            <td class="amount">{usd(item.monthly)}</td>
            <td class="amount">
              {usd(item.min)}–{usd(item.max)}
            </td>
            <td class="amount">{usd(item.total)}</td>
            <td class="count">{item.count}</td>
            <td class="date"
              >{formatDateShort(
                item.lastDate,
                item.lastYear,
                item.lastMonth
              )}</td
            >
            <td class="review">
              <button on:click={() => decide(item, 'confirmed')}>Confirm</button
              >
              <button on:click={() => decide(item, 'dismissed')}>Dismiss</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}

  {#if dismissed.length > 0}
    <details>
      <summary>Dismissed ({dismissed.length})</summary>
      <ul>
        {#each dismissed as item (item.id)}
          <li class="review">
            {names.get(item.merchantId)}
            <button on:click={() => removeRecurringItem(item.id)}>
              Restore
            </button>
          </li>
        {/each}
      </ul>
    </details>
  {/if}
</div>

<style>
  .recurring {
    display: flex;
    flex-direction: column;
    gap: var(--s5);
  }

  .link {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .review {
    white-space: nowrap;
  }
  .review button {
    font-family: var(--font-mono);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: transparent;
    cursor: pointer;
  }
  h2 {
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 1.75rem;
    margin: 0;
    width: 100%;
    flex: 0 0 100%;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    gap: 2rem;
  }

  .controls {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s4);
    background-color: var(--paper-warm);
    border-radius: var(--radius);
    max-width: 400px;
  }

  .controls label {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.9rem;
    font-weight: 500;
    white-space: nowrap;
  }

  .controls input {
    width: 60px;
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    font-size: 0.9rem;
    background-color: var(--paper);
    color: var(--ink);
  }

  .card {
    background-color: var(--paper-warm);
    color: var(--ink);
    font-family: var(--font-display);
    padding: var(--s4);
  }

  .tolerance-hint {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 0.85rem;
    white-space: nowrap;
  }

  .empty {
    padding: var(--s5);
    text-align: center;
    color: var(--ink-muted);
    background-color: var(--paper-warm);
    border-radius: var(--radius);
  }

  .empty p {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.95rem;
  }

  .empty .hint {
    color: var(--ink-faint);
    font-size: 0.85rem;
    margin-top: var(--s2);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--font-mono);
    background: var(--paper);
  }

  thead {
    position: sticky;
    top: 0;
    background-color: var(--paper-warm);
    border-bottom: 2px solid var(--rule);
  }

  th {
    padding: var(--s4);
    text-align: left;
    color: var(--ink-muted);
    font-size: 0.85rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  th.amount,
  th.count {
    text-align: right;
  }

  tbody tr {
    border-bottom: 1px solid var(--paper-rule);
  }

  tbody tr:hover {
    background-color: var(--paper-warm);
  }

  td {
    padding: var(--s4);
    color: var(--ink);
    font-size: 0.95rem;
  }

  td.merchant {
    font-weight: 500;
    max-width: 200px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  td.amount,
  td.count {
    text-align: right;
  }

  td.amount {
    color: var(--accent-debit);
    font-weight: 600;
  }

  td.count {
    color: var(--ink-muted);
    font-weight: 500;
  }

  td.date {
    color: var(--ink-faint);
    font-size: 0.9rem;
  }
</style>
