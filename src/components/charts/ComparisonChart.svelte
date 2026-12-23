<script>
  import { token } from '../../lib/theme.js';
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
        {
          label: first.name,
          data: first.values,
          backgroundColor: () => token('--chart-a'),
        },
        {
          label: second.name,
          data: second.values,
          backgroundColor: () => token('--chart-b'),
        },
        {
          type: 'line',
          label: 'Difference (B − A)',
          data: second.values.map(
            (value, index) => value - first.values[index]
          ),
          borderColor: () => token('--text'),
          backgroundColor: () => token('--text'),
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
