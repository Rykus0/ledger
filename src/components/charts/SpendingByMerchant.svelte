<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { drillDown } from '../../stores/data.js';

  export let merchants = [];
  export let transactions = [];

  // Past this the legend crowds out the chart; tooltips still name each segment
  const MAX_LEGEND = 15;

  let canvas;
  let chart = null;
  let ids = []; // merchant id behind each segment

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
      ids: ranked.map((m) => m.id),
      labels: ranked.map((m) => m.name),
      data: ranked.map((m) => spending[m.id]),
      colors: ranked.map((m) => m.color),
    };
  }

  function update(merchants, transactions) {
    const d = buildData(merchants, transactions);
    ids = d.ids;
    chart.data.labels = d.labels;
    chart.options.plugins.legend.display = d.labels.length <= MAX_LEGEND;
    chart.data.datasets[0].data = d.data;
    chart.data.datasets[0].backgroundColor = d.colors;
    chart.update();
  }

  onMount(() => {
    if (!canvas) return;

    const d = buildData(merchants, transactions);
    const { labels, data, colors } = d;
    ids = d.ids;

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
        onClick: (event, [element]) => {
          if (element) drillDown({ merchantId: ids[element.index] });
        },
        onHover: (event, elements) => {
          event.native.target.style.cursor =
            elements.length > 0 ? 'pointer' : 'default';
        },
        plugins: {
          legend: {
            display: labels.length <= MAX_LEGEND,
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
