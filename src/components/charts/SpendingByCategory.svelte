<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let txs = [];
  export let cats = [];
  export let tags = [];

  let canvas;
  let chart;

  $: if (chart) update();

  function buildData(txs, cats, tags) {
    const totals = {};
    for (const tag of tags) {
      const tx = txs.find((t) => t.id === tag.txId);
      if (!tx || tx.type !== 'DEBIT') continue;
      totals[tag.categoryId] = (totals[tag.categoryId] || 0) + tx.amount;
    }
    const labeled = cats.filter((c) => totals[c.id]);
    return {
      labels: labeled.map((c) => c.name),
      data: labeled.map((c) => totals[c.id]),
      colors: labeled.map((c) => c.color),
    };
  }

  function update() {
    const d = buildData(txs, cats, tags);
    chart.data.labels = d.labels;
    chart.data.datasets[0].data = d.data;
    chart.data.datasets[0].backgroundColor = d.colors;
    chart.update();
  }

  onMount(() => {
    const d = buildData(txs, cats, tags);
    chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: d.labels,
        datasets: [
          {
            data: d.data,
            backgroundColor: d.colors,
            borderWidth: 2,
            borderColor: '#f5f0e8',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: { family: 'DM Mono', size: 10 }, boxWidth: 12 },
          },
        },
      },
    });
  });

  onDestroy(() => chart?.destroy());
</script>

<div class="wrap">
  {#if cats.length === 0 || tags.length === 0}
    <p class="muted empty">
      Tag transactions with categories to see this chart.
    </p>
  {:else}
    <canvas bind:this={canvas}></canvas>
  {/if}
</div>

<style>
  .wrap {
    height: 220px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .empty {
    font-size: 11px;
    text-align: center;
    max-width: 200px;
  }
</style>
