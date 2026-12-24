<script>
  import {
    recurring,
    merchants,
    transactions,
    saveRecurringItem,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import Alert from './Alert.svelte';
  import { findAlerts } from '../../lib/forecast.js';

  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: alerts = findAlerts($recurring, $transactions);
</script>

{#if alerts.length > 0}
  <Alert title="Needs attention">
    <ul>
      {#each alerts as alert (`${alert.type}-${alert.item.id}`)}
        <li>
          <strong>{names.get(alert.item.merchantId)}</strong>:
          {#if alert.type === 'missed'}
            expected around {alert.date.toLocaleDateString('en-US')}, not in
            your imported data. It may be late or cancelled.
          {:else}
            latest charge was {usd(alert.amount)}, above the saved {usd(
              alert.item.amount
            )}.
            <button
              on:click={() =>
                saveRecurringItem({ ...alert.item, amount: alert.amount })}
            >
              Use {usd(alert.amount)}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  </Alert>
{/if}
