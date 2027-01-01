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

  let selectedCategoryId = null;
  let selectedCategoryName = '';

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
      <h3>
        By Category
        {#if selectedCategoryId !== null}
          &gt;
          <button
            class="link chart-category-button"
            aria-label="Back to all categories"
            on:click={() => (selectedCategoryId = null)}
          >
            {selectedCategoryName}<span
              class="chart-clear-icon"
              aria-hidden="true">×</span
            >
          </button>
        {/if}
      </h3>
      <SpendingByCategory
        txs={$reportTxs}
        cats={$categories}
        tags={$effectiveTags}
        bind:selectedCategoryId
        bind:selectedCategoryName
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
