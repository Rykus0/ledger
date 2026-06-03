<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { MONTHS } from '../../lib/format.js';

  export let txs = [];

  let canvas;
  let chart;

  $: if (chart && txs) update();

  function buildData(txs) {
    const debits = Array(12).fill(0);
    const credits = Array(12).fill(0);
    for (const tx of txs) {
      if (!tx.month) continue;
      const i = tx.month - 1;
      if (tx.type === 'DEBIT') debits[i] += tx.amount;
      if (tx.type === 'CREDIT') credits[i] += tx.amount;
    }
    return { debits, credits };
  }

  function update() {
    const { debits, credits } = buildData(txs);
    chart.data.datasets[0].data = debits;
    chart.data.datasets[1].data = credits;
    chart.update();
  }

  onMount(() => {
    const { debits, credits } = buildData(txs);
    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: MONTHS.slice(1),
        datasets: [
          {
            label: 'Out',
            data: debits,
            backgroundColor: '#c9866b',
            borderRadius: 2,
          },
          {
            label: 'In',
            data: credits,
            backgroundColor: '#6b9e82',
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { font: { family: 'DM Mono', size: 11 } } },
        },
        scales: {
          x: {
            grid: { color: '#d9d1c3' },
            ticks: { font: { family: 'DM Mono', size: 11 } },
          },
          y: {
            grid: { color: '#d9d1c3' },
            ticks: { font: { family: 'DM Mono', size: 11 } },
          },
        },
      },
    });
  });

  onDestroy(() => chart?.destroy());
</script>

<div class="wrap"><canvas bind:this={canvas}></canvas></div>

<style>
  .wrap {
    height: 220px;
    position: relative;
  }
</style>
