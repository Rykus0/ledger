<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let txs = [];
  export let cats = [];
  export let tags = [];

  let canvas;
  let chart;
  let empty = false;

  // Inputs are arguments so Svelte re-runs this when any of them changes
  $: if (chart) update(txs, cats, tags);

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

  function update(txs, cats, tags) {
    const d = buildData(txs, cats, tags);
    empty = d.data.length === 0;
    chart.data.labels = d.labels;
    chart.data.datasets[0].data = d.data;
    chart.data.datasets[0].backgroundColor = d.colors;
    chart.update();
  }

  onMount(() => {
    const d = buildData(txs, cats, tags);
    empty = d.data.length === 0;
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
  <!-- The canvas stays mounted so the chart survives an empty filter result -->
  <div class="canvas-box" class:hidden={empty}>
    <canvas bind:this={canvas}></canvas>
  </div>
  {#if empty}
    <p class="muted empty">No categorized spending to show.</p>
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
  .canvas-box {
    position: relative;
    width: 100%;
    height: 100%;
  }
  .hidden {
    display: none;
  }
  .empty {
    font-size: 11px;
    text-align: center;
    max-width: 200px;
  }
</style>
