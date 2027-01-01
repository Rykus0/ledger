<script>
  import { token } from '../../lib/theme.js';
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { drillDown } from '../../stores/data.js';

  export let txs = [];
  export let cats = [];
  export let tags = [];
  export let selectedCategoryId = null;
  export let selectedCategoryName = '';

  let canvas;
  let chart;
  let ids = []; // category id behind each segment
  let empty = false;

  $: selectedCategoryName =
    cats.find((category) => category.id === selectedCategoryId)?.name ?? '';

  // Inputs are arguments so Svelte re-runs this when any of them changes
  $: if (chart) update(txs, cats, tags, selectedCategoryId);

  function buildData(txs, cats, tags, parentId) {
    const totals = {};
    const categoryById = new Map(
      cats.map((category) => [category.id, category])
    );
    for (const tag of tags) {
      const tx = txs.find((t) => t.id === tag.txId);
      if (!tx || tx.type !== 'DEBIT') continue;
      const category = categoryById.get(tag.categoryId);
      const key = parentId === null ? category?.parentId : tag.categoryId;
      if (key) totals[key] = (totals[key] || 0) + tx.amount;
    }
    const labeled =
      parentId === null
        ? cats.filter(
            (category) => category.parentId == null && totals[category.id]
          )
        : cats.filter(
            (category) => category.parentId === parentId && totals[category.id]
          );
    const ordered = labeled.toSorted((a, b) => a.name.localeCompare(b.name));
    return {
      ids: ordered.map((c) => c.id),
      labels: ordered.map((c) => c.name),
      data: ordered.map((c) => totals[c.id]),
      colors: ordered.map((c) => c.color),
    };
  }

  function update(txs, cats, tags, parentId) {
    const d = buildData(txs, cats, tags, parentId);
    empty = d.data.length === 0;
    ids = d.ids;
    chart.data.labels = d.labels;
    chart.data.datasets[0].data = d.data;
    chart.data.datasets[0].backgroundColor = d.colors;
    chart.update();
  }

  onMount(() => {
    const d = buildData(txs, cats, tags, selectedCategoryId);
    empty = d.data.length === 0;
    ids = d.ids;
    chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: d.labels,
        datasets: [
          {
            data: d.data,
            backgroundColor: d.colors,
            borderWidth: 2,
            borderColor: () => token('--surface'),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (event, [element]) => {
          if (!element) return;
          const categoryId = ids[element.index];
          if (selectedCategoryId === null) selectedCategoryId = categoryId;
          else drillDown({ categoryId });
        },
        onHover: (event, elements) => {
          event.native.target.style.cursor =
            elements.length > 0 ? 'pointer' : 'default';
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 12 },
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
