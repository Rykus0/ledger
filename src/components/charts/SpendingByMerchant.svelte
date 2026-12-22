<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let merchants = [];
  export let transactions = [];

  let canvas;
  let chart = null;

  // Inputs are arguments so Svelte re-runs this when either changes
  $: if (chart) update(merchants, transactions);

  function buildData(merchants, transactions) {
    const spending = {};
    for (const tx of transactions) {
      if (tx.merchantId && tx.type === 'DEBIT') {
        spending[tx.merchantId] = (spending[tx.merchantId] || 0) + tx.amount;
      }
    }

    const ranked = merchants
      .filter((m) => spending[m.id] > 0)
      .toSorted((a, b) => spending[b.id] - spending[a.id]);
    return {
      labels: ranked.map((m) => m.name),
      data: ranked.map((m) => spending[m.id]),
      colors: ranked.map((m) => m.color),
    };
  }

  function update(merchants, transactions) {
    const d = buildData(merchants, transactions);
    chart.data.labels = d.labels;
    chart.data.datasets[0].data = d.data;
    chart.data.datasets[0].backgroundColor = d.colors;
    chart.update();
  }

  onMount(() => {
    if (!canvas) return;

    const { labels, data, colors } = buildData(merchants, transactions);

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
