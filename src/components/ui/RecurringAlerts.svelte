<script>
  import {
    recurring,
    merchants,
    transactions,
    saveRecurringItem,
  } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
  import { findAlerts } from '../../lib/forecast.js';

  $: names = new Map($merchants.map((m) => [m.id, m.name]));
  $: alerts = findAlerts($recurring, $transactions);
</script>

{#if alerts.length > 0}
  <section>
    <h3>Needs attention</h3>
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
  </section>
{/if}

<style>
  section {
    padding: var(--s4);
    border: 1px solid var(--accent-debit);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    font-size: 0.9rem;
  }
  li {
    margin-top: var(--s2);
  }
  button {
    font-family: var(--font-mono);
    cursor: pointer;
  }
</style>
