<script>
  import {
    undatedTxs,
    availableYears,
    effectiveTags,
    categories,
    includeTransfers,
    transactions,
  } from '../../stores/data.js';
  import { MONTHS, usd } from '../../lib/format.js';
  import { countable } from '../../lib/transfers.js';
  import { monthsIn, defaultPeriods, totalsBy } from '../../lib/compare.js';
  import ComparisonChart from '../charts/ComparisonChart.svelte';

  const monthNumbers = monthsIn({ from: 1, to: 12 });
  let periods = null;
  let type = 'DEBIT';
  let group = 'month';

  $: if (!periods && $transactions.length > 0) {
    periods = defaultPeriods($transactions);
  }
  $: txs = countable($undatedTxs, $includeTransfers);
  $: result =
    periods && compare(txs, periods, type, group, $effectiveTags, $categories);

  const name = (period) =>
    `${MONTHS[period.from]}–${MONTHS[period.to]} ${period.year}`;
  const sum = (values) => values.reduce((total, value) => total + value, 0);

  function compare(txs, periods, type, group, tags, cats) {
    const categoryOf = new Map(tags.map((t) => [t.txId, t.categoryId]));
    const keyOf =
      group === 'month'
        ? (tx) => tx.month
        : (tx) => categoryOf.get(tx.id) ?? null;
    const totals = periods.map((p) => totalsBy(txs, p, type, keyOf));

    let labels;
    let values;
    if (group === 'month') {
      // Months are paired by position: the first of A against the first of B
      const months = periods.map((p) => monthsIn(p));
      const length = Math.max(...months.map((list) => list.length));
      const positions = Array.from({ length }, (_, index) => index);
      labels = positions.map((index) =>
        [...new Set(months.map((list) => MONTHS[list[index]]))]
          .filter(Boolean)
          .join(' / ')
      );
      values = totals.map((map, side) =>
        positions.map((index) => map.get(months[side][index]) ?? 0)
      );
    } else {
      const names = new Map(cats.map((c) => [c.id, c.name]));
      const keys = [...new Set(totals.flatMap((map) => [...map.keys()]))];
      labels = keys.map((key) => names.get(key) ?? 'Uncategorized');
      values = totals.map((map) => keys.map((key) => map.get(key) ?? 0));
    }

    const [a, b] = values.map((list) => sum(list));
    return {
      labels,
      first: { name: `A: ${name(periods[0])}`, values: values[0] },
      second: { name: `B: ${name(periods[1])}`, values: values[1] },
      a,
      b,
      percent: a ? ((b - a) / a) * 100 : null,
    };
  }
</script>

<div class="compare">
  <h2>Compare</h2>

  {#if !periods}
    <p class="muted">Import transactions to compare them.</p>
  {:else}
    <div class="controls">
      {#each periods as period, index (index)}
        {@const side = index === 0 ? 'A' : 'B'}
        <fieldset>
          <legend>Period {side}</legend>
          <select aria-label="Year {side}" bind:value={period.year}>
            {#each $availableYears as year (year)}
              <option value={year}>{year}</option>
            {/each}
          </select>
          <select
            aria-label="First month {side}"
            bind:value={period.from}
            on:change={() => (period.to = Math.max(period.to, period.from))}
          >
            {#each monthNumbers as number (number)}
              <option value={number}>{MONTHS[number]}</option>
            {/each}
          </select>
          to
          <select
            aria-label="Last month {side}"
            bind:value={period.to}
            on:change={() => (period.from = Math.min(period.from, period.to))}
          >
            {#each monthNumbers as number (number)}
              <option value={number}>{MONTHS[number]}</option>
            {/each}
          </select>
        </fieldset>
      {/each}

      <select aria-label="Show" bind:value={type}>
        <option value="DEBIT">Spending</option>
        <option value="CREDIT">Income</option>
      </select>
      <select aria-label="Group by" bind:value={group}>
        <option value="month">By month</option>
        <option value="category">By category</option>
      </select>
    </div>

    <p class="summary">
      A <strong>{usd(result.a)}</strong> · B <strong>{usd(result.b)}</strong> ·
      Difference
      <strong
        >{result.b >= result.a ? '+' : '−'}{usd(
          Math.abs(result.b - result.a)
        )}</strong
      >
      {#if result.percent !== null}
        ({result.percent >= 0 ? '+' : ''}{result.percent.toFixed(1)}%)
      {/if}
    </p>

    <ComparisonChart
      labels={result.labels}
      first={result.first}
      second={result.second}
    />

    <p class="muted">
      Uses the account, category, merchant and search filters. The sidebar’s
      year and month filters don’t apply here.
    </p>
  {/if}
</div>

<style>
  .compare {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    font-family: var(--font-mono);
  }
  h2 {
    font-family: var(--font-display);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--s3);
  }
  fieldset {
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    padding: var(--s2) var(--s3);
  }
  select {
    font-family: var(--font-mono);
    padding: var(--s1) var(--s2);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }
</style>
