<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let merchants = [];
  export let transactions = [];

  let canvas;
  let chart = null;

  function getSpendByMerchant() {
    const spending = {};
    for (const merchant of merchants) {
      spending[merchant.id] = 0;
    }

    for (const tx of transactions) {
      if (tx.merchantId && tx.type === 'DEBIT') {
        spending[tx.merchantId] = (spending[tx.merchantId] || 0) + tx.amount;
      }
    }

    return spending;
  }

  onMount(() => {
    if (!canvas) return;

    const spending = getSpendByMerchant();
    const labels = merchants
      .filter((m) => spending[m.id] > 0)
      .toSorted((a, b) => spending[b.id] - spending[a.id])
      .map((m) => m.name);
    const data = labels.map((name) => {
      const merchant = merchants.find((m) => m.name === name);
      return spending[merchant.id];
    });
    const colors = merchants
      .filter((m) => spending[m.id] > 0)
      .toSorted((a, b) => spending[b.id] - spending[a.id])
      .map((m) => m.color);

    chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors,
            borderColor: 'var(--paper)',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'var(--font-mono)', size: 11 },
              color: 'var(--ink-muted)',
              padding: 12,
              boxWidth: 12,
            },
          },
        },
      },
    });
  });

  onDestroy(() => {
    if (chart) {
      chart.destroy();
      chart = null;
    }
  });
</script>

<div class="wrap">
  <canvas bind:this={canvas} />
</div>

<style>
  .wrap {
    height: 300px;
    position: relative;
  }
</style>
