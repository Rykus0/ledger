import Chart from 'chart.js/auto';

/** Current value of a colour token, for drawing on canvas. */
export const token = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function applyChartTheme() {
  Chart.defaults.color = token('--muted');
  Chart.defaults.borderColor = token('--border');
  Chart.defaults.font.family = token('--font');
  for (const chart of Object.values(Chart.instances)) chart.update();
}

/** Keep charts in step with the system's light or dark setting. */
export function followSystemTheme() {
  applyChartTheme();
  globalThis
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', applyChartTheme);
}
