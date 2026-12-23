<script>
  import {
    accounts,
    transactions,
    saveAccount,
    removeAccount,
  } from '../../stores/data.js';

  $: used = new Set($transactions.map((tx) => tx.accountId));

  function rename(account, event) {
    const name = event.target.value.trim();
    if (name) saveAccount({ ...account, name });
    else event.target.value = account.name;
  }
</script>

{#if $accounts.length > 0}
  <section>
    <h3>Accounts</h3>
    {#each $accounts as account (account.id)}
      <div class="row">
        <input
          aria-label="Account name"
          value={account.name}
          on:change={(event) => rename(account, event)}
        />
        <select
          aria-label="Type of {account.name}"
          value={account.kind}
          on:change={(event) =>
            saveAccount({ ...account, kind: event.target.value })}
        >
          <option value="checking">Checking</option>
          <option value="credit">Credit card</option>
        </select>
        <button
          disabled={used.has(account.id)}
          title={used.has(account.id)
            ? 'Remove or move its uploads first'
            : undefined}
          on:click={() => removeAccount(account.id)}
        >
          Delete
        </button>
      </div>
    {/each}
  </section>
{/if}
