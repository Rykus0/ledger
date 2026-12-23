<script>
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let labels;
  export let first; // name and one value per label
  export let second;

  let canvas;
  let chart;

  // Inputs are arguments so Svelte re-runs this when any of them changes
  $: if (chart) update(labels, first, second);

  function buildData(labels, first, second) {
    return {
      labels,
      datasets: [
        { label: first.name, data: first.values, backgroundColor: '#b8ab92' },
        { label: second.name, data: second.values, backgroundColor: '#c9866b' },
        {
          type: 'line',
          label: 'Difference (B − A)',
          data: second.values.map(
            (value, index) => value - first.values[index]
          ),
          borderColor: '#2b2620',
          backgroundColor: '#2b2620',
        },
      ],
    };
  }

  function update(labels, first, second) {
    chart.data = buildData(labels, first, second);
    chart.update();
  }

  onMount(() => {
    chart = new Chart(canvas, {
      type: 'bar',
      data: buildData(labels, first, second),
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
      },
    });
  });

  onDestroy(() => chart?.destroy());
</script>

<div class="box">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .box {
    position: relative;
    height: 380px;
  }
</style>
