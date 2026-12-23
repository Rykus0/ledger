<script>
  import {
    reportTxs,
    categories,
    merchants,
    effectiveTags,
    summary,
  } from '../../stores/data.js';
  import { spendForMerchant, drillDown } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import SpendingByMonth from '../charts/SpendingByMonth.svelte';
  import SpendingByCategory from '../charts/SpendingByCategory.svelte';
  import SpendingByMerchant from '../charts/SpendingByMerchant.svelte';

  // Top merchants by spend
  $: topMerchants = $merchants
    .map((m) => ({
      id: m.id,
      name: m.name,
      spend: spendForMerchant(m.id, $reportTxs),
    }))
    .filter((m) => m.spend > 0)
    .toSorted((a, b) => b.spend - a.spend)
    .slice(0, 10);
</script>

<div class="dashboard">
  <h2>Overview</h2>

  <div class="kpi-row">
    <div class="kpi">
      <span class="kpi-label">Total In</span>
      <span class="kpi-val credit">{usd($summary.credits)}</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Total Out</span>
      <span class="kpi-val debit">{usd($summary.debits)}</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Net</span>
      <span
        class="kpi-val"
        class:credit={$summary.net >= 0}
        class:debit={$summary.net < 0}
      >
        {usd($summary.net)}
      </span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Transactions</span>
      <span class="kpi-val">{$summary.count}</span>
    </div>
  </div>

  <div class="charts-row">
    <div class="chart-box wide">
      <h3>Monthly Spending</h3>
      <SpendingByMonth txs={$reportTxs} />
    </div>
    <div class="chart-box">
      <h3>By Category</h3>
      <SpendingByCategory
        txs={$reportTxs}
        cats={$categories}
        tags={$effectiveTags}
      />
    </div>
  </div>

  <div class="chart-box">
    <h3>By Merchant</h3>
    <SpendingByMerchant merchants={$merchants} transactions={$reportTxs} />
  </div>

  <div class="section">
    <h3>Top Merchants</h3>
    {#if topMerchants.length === 0}
      <p class="muted">No merchant data yet.</p>
    {:else}
      <table>
        <thead><tr><th>Merchant</th><th class="r">Amount</th></tr></thead>
        <tbody>
          {#each topMerchants as merchant (merchant.id)}
            <tr
              class="clickable"
              on:click={() => drillDown({ merchantId: merchant.id })}
            >
              <td class="desc" title={merchant.name}>
                <button class="link">{merchant.name}</button>
              </td>
              <td class="r debit">{usd(merchant.spend)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</div>

<style>
  .dashboard {
    display: flex;
    flex-direction: column;
    gap: var(--s6);
    max-width: 1100px;
  }
  h2 {
    font-size: 2rem;
    margin-bottom: var(--s2);
  }
  h3 {
    font-size: 1.1rem;
    margin-bottom: var(--s3);
  }

  .kpi-row {
    display: flex;
    gap: var(--s4);
    flex-wrap: wrap;
  }
  .kpi {
    flex: 1;
    min-width: 140px;
    padding: var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    display: flex;
    flex-direction: column;
    gap: var(--s1);
  }
  .kpi-label {
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-faint);
  }
  .kpi-val {
    font-size: 1.4rem;
    font-family: var(--font-display);
  }

  .charts-row {
    display: flex;
    gap: var(--s4);
    flex-wrap: wrap;
  }
  .chart-box {
    flex: 1;
    min-width: 280px;
    padding: var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }
  .chart-box.wide {
    flex: 2;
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
  .clickable {
    cursor: pointer;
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
  }
  .r {
    text-align: right;
  }
  .desc {
    max-width: 400px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
